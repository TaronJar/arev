import { app, BrowserWindow, ipcMain, sharedTexture } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Mpv from 'electron-libmpv'
import { searchJacRed } from './jacred'
import './tmdb'

const currentDirectory = fileURLToPath(new URL('.', import.meta.url))

const defaultJacRedUrl = 'http://127.0.0.1:9117'
let jacRedBaseUrl = defaultJacRedUrl
let jacRedApiKey = ''
let torrServerBaseUrl = 'http://127.0.0.1:8090'
let torrServerUsername = ''
let torrServerPassword = ''

type ServerSettings = { baseUrl?: unknown; username?: unknown; password?: unknown; apiKey?: unknown }
function normalizeHttpUrl(value: unknown, fallback: string): string {
  const raw = typeof value === 'string' && value.trim() ? value.trim() : fallback
  const parsed = new URL(raw)
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new TypeError('Используйте HTTP- или HTTPS-адрес.')
  parsed.username = ''
  parsed.password = ''
  return parsed.toString().replace(/\/+$/, '')
}
function basicAuth(username: string, password: string): string {
  return username ? 'Basic ' + Buffer.from(username + ':' + password).toString('base64') : ''
}
function serverHeaders(username: string, password: string): Record<string, string> {
  const authorization = basicAuth(username, password)
  return authorization ? { Authorization: authorization } : {}
}
function resolveTorrSettings(value?: ServerSettings) {
  return {
    baseUrl: normalizeHttpUrl(value?.baseUrl ?? torrServerBaseUrl, torrServerBaseUrl),
    username: typeof value?.username === 'string' ? value.username : torrServerUsername,
    password: typeof value?.password === 'string' ? value.password : torrServerPassword
  }
}

function normalizeJacRedUrl(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError('Укажите адрес сервера JacRed.')
  }
  let parsed: URL
  try {
    parsed = new URL(value.trim())
  } catch {
    throw new TypeError('Некорректный адрес сервера.')
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new TypeError('Используйте корректный HTTP- или HTTPS-адрес без логина и пароля.')
  }
  return parsed.toString().replace(/\/+$/, '')
}

function loadJacRedSettings() {
  const settingsPath = join(app.getPath('userData'), 'settings.json')
  try {
    const settings = JSON.parse(readFileSync(settingsPath, 'utf8')) as { jacRedUrl?: unknown; jacRedApiKey?: unknown; torrServerUrl?: unknown; torrServerUsername?: unknown; torrServerPassword?: unknown }
    jacRedBaseUrl = normalizeHttpUrl(settings.jacRedUrl || process.env.AREV_JACRED_URL, defaultJacRedUrl)
    jacRedApiKey = typeof settings.jacRedApiKey === 'string' ? settings.jacRedApiKey : process.env.AREV_JACRED_API_KEY || ''
    torrServerBaseUrl = normalizeHttpUrl(settings.torrServerUrl, 'http://127.0.0.1:8090')
    torrServerUsername = typeof settings.torrServerUsername === 'string' ? settings.torrServerUsername : ''
    torrServerPassword = typeof settings.torrServerPassword === 'string' ? settings.torrServerPassword : ''
  } catch {
    jacRedBaseUrl = normalizeHttpUrl(process.env.AREV_JACRED_URL, defaultJacRedUrl)
    jacRedApiKey = process.env.AREV_JACRED_API_KEY || ''
  }
}
function persistServerSettings() {
  const settingsPath = join(app.getPath('userData'), 'settings.json')
  writeFileSync(settingsPath, JSON.stringify({ jacRedUrl: jacRedBaseUrl, jacRedApiKey, torrServerUrl: torrServerBaseUrl, torrServerUsername, torrServerPassword }, null, 2), 'utf8')
}

let mpv: Mpv | null = null
let mainWindow: BrowserWindow | null = null
let firstFrameLogged = false
let torrServer: ChildProcess | null = null

const torrServerUrl = 'http://127.0.0.1:8090'
let torrServerStartup: Promise<void> | null = null

ipcMain.handle('window:minimize', () => mainWindow?.minimize())
ipcMain.handle('window:toggle-maximize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false
  if (mainWindow.isMaximized()) mainWindow.unmaximize()
  else mainWindow.maximize()
  return mainWindow.isMaximized()
})
ipcMain.handle('window:close', () => mainWindow?.close())

ipcMain.handle('servers:get-settings', () => ({ jacRedUrl: jacRedBaseUrl, jacRedApiKey, torrServerUrl: torrServerBaseUrl, torrServerUsername, torrServerPassword }))
ipcMain.handle('servers:save-settings', (_event, value: ServerSettings & { jacRedUrl?: unknown; jacRedApiKey?: unknown; torrServerUrl?: unknown; torrServerUsername?: unknown; torrServerPassword?: unknown }) => {
  jacRedBaseUrl = normalizeHttpUrl(value.jacRedUrl, defaultJacRedUrl)
  jacRedApiKey = typeof value.jacRedApiKey === 'string' ? value.jacRedApiKey.trim() : ''
  torrServerBaseUrl = normalizeHttpUrl(value.torrServerUrl, 'http://127.0.0.1:8090')
  torrServerUsername = typeof value.torrServerUsername === 'string' ? value.torrServerUsername : ''
  torrServerPassword = typeof value.torrServerPassword === 'string' ? value.torrServerPassword : ''
  persistServerSettings()
  return { ok: true }
})
ipcMain.handle('torrserver:test', async (_event, value?: ServerSettings) => {
  const settings = resolveTorrSettings(value)
  const response = await fetch(new URL('/echo', settings.baseUrl), { headers: serverHeaders(settings.username, settings.password), signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw new Error('TorrServer вернул HTTP ' + response.status)
  return { ok: true, response: await response.text().catch(() => '') }
})
ipcMain.handle('jacred:test-server', async (_event, value: { baseUrl?: unknown; apiKey?: unknown }) => {
  const baseUrl = normalizeHttpUrl(value?.baseUrl, defaultJacRedUrl)
  const results = await searchJacRed('ArevConnectionCheck', baseUrl, typeof value?.apiKey === 'string' ? value.apiKey : '')
  return { ok: true, baseUrl, resultCount: results.length }
})


ipcMain.handle('player:add-torrent', async (_event, magnetValue: unknown, settingsValue?: ServerSettings) => {
  if (typeof magnetValue !== 'string' || !magnetValue.trim().toLowerCase().startsWith('magnet:?')) throw new TypeError('Некорректная magnet-ссылка.')
  const settings = resolveTorrSettings(settingsValue)
  const response = await fetch(new URL('/torrents', settings.baseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...serverHeaders(settings.username, settings.password) },
    body: JSON.stringify({ action: 'add', link: magnetValue.trim() }),
    signal: AbortSignal.timeout(120000)
  })
  if (!response.ok) throw new Error('TorrServer вернул HTTP ' + response.status + '.')
  const body = await response.text()
  let parsed: Record<string, unknown> = {}
  try { parsed = JSON.parse(body) as Record<string, unknown> } catch { /* some TorrServer builds return an empty response */ }
  const statUrl = new URL('/stream', settings.baseUrl)
  statUrl.searchParams.set('link', typeof parsed.hash === 'string' ? parsed.hash : magnetValue.trim())
  statUrl.searchParams.set('stat', '')
  const statResponse = await fetch(statUrl, { headers: serverHeaders(settings.username, settings.password), signal: AbortSignal.timeout(120000) })
  if (!statResponse.ok) throw new Error('Не удалось получить список файлов TorrServer: HTTP ' + statResponse.status)
  const status = await statResponse.json() as { hash?: string; file_stats?: Array<{ id?: number; path?: string; length?: number }> }
  const files = (status.file_stats || []).filter((file) => Number.isInteger(file.id) && typeof file.path === 'string').map((file) => ({ id: Number(file.id), path: String(file.path), length: Number(file.length) || 0 }))
  const hash = status.hash || (typeof parsed.hash === 'string' ? parsed.hash : magnetValue.trim())
  if (!files.length) throw new Error('TorrServer не вернул видеофайлы раздачи.')
  return { hash, files }
})
ipcMain.handle('player:play-file', async (_event, linkValue: unknown, titleValue: unknown, indexValue: unknown, settingsValue?: ServerSettings) => {
  if (typeof linkValue !== 'string' || !linkValue.trim()) throw new TypeError('Не указан торрент или hash.')
  if (!Number.isInteger(Number(indexValue))) throw new TypeError('Не выбран видеофайл.')
  if (!mpv?.getBackendInfo().initialized) throw new Error('Видеодвижок mpv не инициализирован.')
  const settings = resolveTorrSettings(settingsValue)
  const title = typeof titleValue === 'string' && titleValue.trim() ? titleValue.trim() : 'Arev stream'
  const streamUrl = new URL('/stream/' + encodeURIComponent(title), settings.baseUrl)
  if (settings.username) { streamUrl.username = settings.username; streamUrl.password = settings.password }
  streamUrl.searchParams.set('link', linkValue)
  streamUrl.searchParams.set('index', String(indexValue))
  streamUrl.searchParams.set('play', '')
  const commandResult = mpv.command('loadfile', streamUrl.toString(), 'replace')
  if (commandResult < 0) throw new Error('mpv не смог открыть поток (код ' + commandResult + ').')
  return { title, index: Number(indexValue) }
})
ipcMain.handle('player:play-torrent', async (_event, magnetValue: unknown, titleValue: unknown, settingsValue?: ServerSettings) => {
  const added = await (async () => {
    const settings = resolveTorrSettings(settingsValue)
    const response = await fetch(new URL('/torrents', settings.baseUrl), { method: 'POST', headers: { 'Content-Type': 'application/json', ...serverHeaders(settings.username, settings.password) }, body: JSON.stringify({ action: 'add', link: magnetValue }), signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw new Error('TorrServer вернул HTTP ' + response.status)
    const stat = new URL('/stream', settings.baseUrl); stat.searchParams.set('link', String(magnetValue)); stat.searchParams.set('stat', '')
    const statusResponse = await fetch(stat, { headers: serverHeaders(settings.username, settings.password), signal: AbortSignal.timeout(120000) })
    if (!statusResponse.ok) throw new Error('Не удалось получить список файлов TorrServer.')
    const status = await statusResponse.json() as { file_stats?: Array<{ id?: number; path?: string }> }
    const video = (status.file_stats || []).find((file) => /\\.(mkv|mp4|avi|mov|m4v|webm|ts|m2ts|mpg|mpeg)$/i.test(file.path || '') && Number.isInteger(file.id))
    if (!video) throw new Error('В раздаче не найден видеофайл.')
    return video
  })()
  const settings = resolveTorrSettings(settingsValue)
  const stream = new URL('/stream/' + encodeURIComponent(String(titleValue || 'Arev')), settings.baseUrl)
  stream.searchParams.set('link', String(magnetValue)); stream.searchParams.set('index', String(added.id)); stream.searchParams.set('play', '')
  const result = mpv?.command('loadfile', stream.toString(), 'replace') ?? -1
  if (result < 0) throw new Error('mpv не смог открыть поток.')
  return { title: String(titleValue || 'Arev'), fileName: added.path }
})

ipcMain.handle('player:get-stats', async () => {
  const read = (name: string): unknown => {
    try { return mpv?.getRawProperty(name, 'node') ?? null }
    catch { return null }
  }
  const backend = mpv?.getBackendInfo() ?? null
  let torrServerConnected = false
  let torrServerStatus: number | null = null
  let torrServerPeers: number | null = null
  try {
    const response = await fetch(torrServerBaseUrl, { headers: serverHeaders(torrServerUsername, torrServerPassword), signal: AbortSignal.timeout(800) })
    torrServerConnected = response.ok
    torrServerStatus = response.status
    const torrentResponse = await fetch(new URL('/torrents', torrServerBaseUrl), { headers: serverHeaders(torrServerUsername, torrServerPassword), signal: AbortSignal.timeout(600) }).catch(() => null)
    if (torrentResponse?.ok) {
      const payload: unknown = await torrentResponse.json().catch(() => null)
      const entries = Array.isArray(payload) ? payload : (payload && typeof payload === 'object' && Array.isArray((payload as { torrents?: unknown }).torrents) ? (payload as { torrents: unknown[] }).torrents : [])
      const first = entries.find((entry) => entry && typeof entry === 'object') as { peers?: unknown; stat?: { peers?: unknown } } | undefined
      const peerValue = Number(first?.peers ?? first?.stat?.peers)
      if (Number.isFinite(peerValue) && peerValue >= 0) torrServerPeers = peerValue
    }
  } catch {
    // Diagnostics must never interrupt playback.
  }
  return {
    playback: { time: read('time-pos'), duration: read('duration'), paused: read('pause'), volume: read('volume'), muted: read('mute'), tracks: read('track-list') },
    video: {
      codec: read('video-codec'), decoder: read('hwdec-current'),
      width: read('video-params/w'), height: read('video-params/h'),
      fps: read('container-fps') ?? read('estimated-vf-fps'),
      bitrate: read('video-bitrate'), pixelFormat: read('video-params/pixelformat'),
      primaries: read('video-params/primaries'), transfer: read('video-params/gamma'),
      matrix: read('video-params/colormatrix')
    },
    audio: {
      codec: read('audio-codec-name'), sampleRate: read('audio-params/samplerate'),
      channels: read('audio-params/channel-count')
    },
    cache: {
      duration: read('demuxer-cache-duration'), speed: read('cache-speed'),
      buffering: read('cache-buffering-state'), paused: read('paused-for-cache'),
      details: read('demuxer-cache-state')
    },
    frames: {
      decoderDropped: read('decoder-frame-drop-count'),
      dropped: read('frame-drop-count'), outputDropped: read('vo-drop-frame-count')
    },
    render: backend ? {
      backend: backend.backend, adapter: backend.adapterDescription ?? null,
      sharedTexture: backend.sharedTexture, hdrSupported: backend.hdrSupported,
      initialized: backend.initialized
    } : null,
    torrServer: { connected: torrServerConnected, status: torrServerStatus, peers: torrServerPeers }
  }
})

ipcMain.handle('player:stop', () => {
  if (mpv?.getBackendInfo().initialized) mpv.command('stop')
})

ipcMain.handle('player:toggle-pause', () => {
  if (mpv?.getBackendInfo().initialized) mpv.command('cycle', 'pause')
})

ipcMain.handle('player:seek', (_event, value: unknown) => {
  if (!mpv?.getBackendInfo().initialized) return
  const seconds = Number(value)
  if (!Number.isFinite(seconds) || seconds < 0) throw new TypeError('Некорректная позиция воспроизведения.')
  mpv.command('seek', seconds, 'absolute+exact')
})

ipcMain.handle('player:set-track', (_event, kind: unknown, value: unknown) => {
  if (!mpv?.getBackendInfo().initialized) return
  if (kind !== 'aid' && kind !== 'sid') throw new TypeError('Неизвестный тип дорожки.')
  const id = value === 'no' ? 'no' : Number(value)
  if (id !== 'no' && (!Number.isInteger(id) || id < 0)) throw new TypeError('Некорректный номер дорожки.')
  const result = mpv.command('set', String(kind), String(id))
  if (result < 0) throw new Error('Не удалось переключить дорожку MPV.')
})

ipcMain.handle('player:set-volume', (_event, value: unknown) => {
  if (!mpv?.getBackendInfo().initialized) return
  const volume = Number(value)
  if (!Number.isFinite(volume)) throw new TypeError('Некорректная громкость.')
  mpv.property('volume', Math.max(0, Math.min(100, volume)))
})

ipcMain.handle('player:toggle-mute', () => {
  if (mpv?.getBackendInfo().initialized) mpv.command('cycle', 'mute')
})

ipcMain.handle('player:set-speed', (_event, value: unknown) => {
  if (!mpv?.getBackendInfo().initialized) return
  const speed = Number(value)
  if (!Number.isFinite(speed) || speed < 0.25 || speed > 4) throw new TypeError('Недопустимая скорость воспроизведения.')
  mpv.property('speed', speed)
})

ipcMain.handle('player:toggle-fullscreen', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { fullscreen: false }
  mainWindow.setFullScreen(!mainWindow.isFullScreen())
  return { fullscreen: mainWindow.isFullScreen() }
})

ipcMain.on('player:resize', (_event, widthValue: unknown, heightValue: unknown) => {
  if (!mpv?.getBackendInfo().initialized) return
  const width = Math.max(2, Math.min(7680, Math.round(Number(widthValue) || 2)))
  const height = Math.max(2, Math.min(4320, Math.round(Number(heightValue) || 2)))
  try {
    mpv.resize(width, height)
  } catch (error) {
    console.error('[mpv] Failed to resize render surface:', error)
  }
})

ipcMain.handle('jacred:search', (_event, query: unknown, settings?: { baseUrl?: unknown; apiKey?: unknown }, card?: { title?: unknown; titleOriginal?: unknown; year?: unknown; isSerial?: unknown }) => {
  if (typeof query !== 'string') throw new TypeError('Поисковый запрос должен быть строкой.')
  const baseUrl = settings?.baseUrl ? normalizeHttpUrl(settings.baseUrl, jacRedBaseUrl) : jacRedBaseUrl
  const apiKey = typeof settings?.apiKey === 'string' ? settings.apiKey : jacRedApiKey
  const cardSearch = card ? {
    title: typeof card.title === 'string' ? card.title : '',
    titleOriginal: typeof card.titleOriginal === 'string' ? card.titleOriginal : '',
    year: typeof card.year === 'string' ? card.year : '',
    isSerial: card.isSerial === true
  } : undefined
  return searchJacRed(query, baseUrl, apiKey, cardSearch)
})

async function startTorrServer() {
  const executableName = 'TorrServer-windows-amd64.exe'
  const executablePath = app.isPackaged
    ? join(process.resourcesPath, 'torrserver', executableName)
    : join(app.getAppPath(), 'resources', 'torrserver', executableName)
  const ffmpegBinPath = app.isPackaged
    ? join(process.resourcesPath, 'ffmpeg', 'bin')
    : join(app.getAppPath(), 'resources', 'ffmpeg', 'bin')
  const dataPath = join(app.getPath('userData'), 'torrserver')

  mkdirSync(dataPath, { recursive: true })

  const torrServerEnv = { ...process.env }
  // Windows environment variable names are case-insensitive. Remove the
  // existing PATH/Path key before adding one combined value.
  for (const key of Object.keys(torrServerEnv)) {
    if (key.toLowerCase() === 'path') delete torrServerEnv[key]
  }
  torrServerEnv.PATH = ffmpegBinPath + delimiter + (process.env.PATH || '')

  try {
    const existing = await fetch(torrServerUrl, { headers: serverHeaders(torrServerUsername, torrServerPassword), signal: AbortSignal.timeout(500) })
    if (existing.ok) {
      console.log('[TorrServer] Existing local server detected:', torrServerUrl)
      return
    }
  } catch {
    // Start the bundled server when no local instance responds.
  }

  console.log('[TorrServer] Starting:', executablePath)
  console.log('[TorrServer] FFmpeg tools directory:', ffmpegBinPath)
  torrServer = spawn(executablePath, [
    '--ip', '127.0.0.1',
    '--port', '8090',
    '--path', dataPath
  ], {
    cwd: dataPath,
    env: torrServerEnv,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  })

  torrServer.stdout?.on('data', (chunk: Buffer) => {
    console.log('[TorrServer]', chunk.toString().trimEnd())
  })
  torrServer.stderr?.on('data', (chunk: Buffer) => {
    console.error('[TorrServer]', chunk.toString().trimEnd())
  })
  torrServer.on('error', (error) => {
    console.error('[TorrServer] Failed to start:', error)
  })
  torrServer.on('exit', (code, signal) => {
    console.log('[TorrServer] Process exited:', { code, signal })
    torrServer = null
  })

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (!torrServer || torrServer.exitCode !== null) {
      throw new Error('TorrServer process exited before becoming ready')
    }

    try {
      const response = await fetch(torrServerUrl, {
        signal: AbortSignal.timeout(750)
      })
      console.log('[TorrServer] Ready:', {
        url: torrServerUrl,
        httpStatus: response.status
      })
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }

  throw new Error('TorrServer did not become ready at ' + torrServerUrl)
}

function stopTorrServer() {
  if (torrServer && !torrServer.killed) {
    console.log('[TorrServer] Stopping local process')
    torrServer.kill()
  }
}

function initializeMpv() {
  try {
    mpv = new Mpv({
      libmpvPath: join(app.getAppPath(), 'libmpv-2.dll'),
      width: 1280,
      height: 720,
      onEvent: (event) => {
        console.log('[mpv event]', event)
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('player:event', event)
      },
      onFrame: (frame) => {
        if (!firstFrameLogged) {
          firstFrameLogged = true
          console.log('[mpv] First video frame:', {
            kind: frame.kind,
            width: frame.width,
            height: frame.height,
            pixelFormat: frame.pixelFormat
          })
        }
        if (
          frame.kind !== 'sharedTexture' ||
          !frame.handle?.ntHandle ||
          !mainWindow ||
          mainWindow.isDestroyed()
        ) {
          mpv?.releaseFrame(frame.slotId, frame.generation)
          return
        }

        try {
          const importedSharedTexture = sharedTexture.importSharedTexture({
            textureInfo: {
              pixelFormat: frame.pixelFormat,
              codedSize: {
                width: frame.width,
                height: frame.height
              },
              handle: {
                ntHandle: frame.handle.ntHandle
              },
              timestamp: frame.timestamp
            },
            allReferencesReleased: () => {
              mpv?.releaseFrame(frame.slotId, frame.generation)
            }
          })

          void sharedTexture
            .sendSharedTexture(
              {
                frame: mainWindow.webContents.mainFrame,
                importedSharedTexture
              },
              frame.width,
              frame.height
            )
            .then(() => {
              importedSharedTexture.release()
            })
            .catch((error: unknown) => {
              console.error('[mpv] Failed to send video frame:', error)
              importedSharedTexture.release()
            })
        } catch (error) {
          mpv?.releaseFrame(frame.slotId, frame.generation)
          console.error('[mpv] Failed to import video frame:', error)
        }
      }
    })

    const result = mpv.initialize({
      width: 1280,
      height: 720,
      preferGpu: true
    })

    console.log('[mpv] Initialization result:', result)
    console.log('[mpv] Backend information:', mpv.getBackendInfo())

    if (result.ok) {
      mpv.observeProperty('time-pos', 'double')
      mpv.observeProperty('duration', 'double')
      mpv.observeProperty('pause', 'flag')
      mpv.observeProperty('volume', 'double')
      mpv.observeProperty('mute', 'flag')
      mpv.observeProperty('paused-for-cache', 'flag')
      mpv.observeProperty('cache-buffering-state', 'int64')
      mpv.observeProperty('video-params/w', 'int64')
      mpv.observeProperty('video-params/h', 'int64')
    }

    if (!result.ok) {
      console.error('[mpv] Initialization failed:', result.error)
    }
  } catch (error) {
    console.error('[mpv] Native module error:', error)
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 860,
    minHeight: 600,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    transparent: false,
    backgroundColor: '#141414',
    title: 'Arev',
    webPreferences: {
      preload: join(currentDirectory, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })

  mainWindow = window

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
  })

  window.once('ready-to-show', () => window.show())

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void window.loadFile(join(currentDirectory, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  loadJacRedSettings()
  initializeMpv()
  createWindow()
  if (torrServerBaseUrl === torrServerUrl) {
    torrServerStartup = startTorrServer()
    void torrServerStartup.catch((error: unknown) => {
      console.error('[TorrServer] Startup failed:', error)
    })
  } else {
    torrServerStartup = Promise.resolve()
    console.log('[TorrServer] Using configured external server:', torrServerBaseUrl)
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  stopTorrServer()
  mpv?.destroy()
  mpv = null
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
