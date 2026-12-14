import { app, BrowserWindow, ipcMain, sharedTexture } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Mpv from 'electron-libmpv'
import { searchJacRed } from './jacred'
import './tmdb'

const currentDirectory = fileURLToPath(new URL('.', import.meta.url))

const defaultJacRedUrl = 'https://jac.red'
let jacRedBaseUrl = defaultJacRedUrl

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
    const settings = JSON.parse(readFileSync(settingsPath, 'utf8')) as { jacRedUrl?: unknown }
    jacRedBaseUrl = normalizeJacRedUrl(settings.jacRedUrl || defaultJacRedUrl)
  } catch {
    jacRedBaseUrl = process.env.AREV_JACRED_URL
      ? normalizeJacRedUrl(process.env.AREV_JACRED_URL)
      : defaultJacRedUrl
  }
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

ipcMain.handle('jacred:get-settings', () => ({ baseUrl: jacRedBaseUrl }))

ipcMain.handle('jacred:save-settings', (_event, value: unknown) => {
  jacRedBaseUrl = normalizeJacRedUrl(value)
  const settingsPath = join(app.getPath('userData'), 'settings.json')
  writeFileSync(settingsPath, JSON.stringify({ jacRedUrl: jacRedBaseUrl }, null, 2), 'utf8')
  return { baseUrl: jacRedBaseUrl }
})

ipcMain.handle('jacred:test-server', async (_event, value: unknown) => {
  const baseUrl = normalizeJacRedUrl(value)
  await searchJacRed('ArevConnectionCheck', baseUrl)
  return { ok: true, baseUrl }
})


ipcMain.handle('player:play-torrent', async (_event, magnetValue: unknown, titleValue: unknown) => {
  if (typeof magnetValue !== 'string' || !magnetValue.trim().toLowerCase().startsWith('magnet:?')) {
    throw new TypeError('У этой раздачи нет корректной magnet-ссылки.')
  }
  if (!mpv?.getBackendInfo().initialized) throw new Error('Видеодвижок mpv не инициализирован.')
  if (!torrServerStartup) throw new Error('TorrServer ещё не запускался.')
  await torrServerStartup

  const magnet = magnetValue.trim()
  const title = typeof titleValue === 'string' && titleValue.trim() ? titleValue.trim() : 'Arev stream'
  const statUrl = new URL('/stream', torrServerUrl)
  statUrl.searchParams.set('link', magnet)
  statUrl.searchParams.set('stat', '')

  let response: Response
  try {
    response = await fetch(statUrl, { signal: AbortSignal.timeout(120_000) })
  } catch (error) {
    const reason = error instanceof Error && error.name === 'TimeoutError'
      ? 'TorrServer не успел получить метаданные раздачи.'
      : 'Не удалось подключиться к TorrServer.'
    throw new Error(reason)
  }
  if (!response.ok) {
    const details = await response.text().catch(() => '')
    throw new Error('TorrServer вернул HTTP ' + response.status + (details ? ': ' + details.slice(0, 240) : '.'))
  }

  const status = await response.json() as { file_stats?: Array<{ id?: number; path?: string; length?: number }> }
  const videoExtensions = new Set(['.mkv', '.mp4', '.avi', '.mov', '.m4v', '.webm', '.ts', '.m2ts', '.mpg', '.mpeg'])
  const videoFile = status.file_stats?.find((file) => {
    const extension = file.path?.toLowerCase().match(/\.[^.\\/]+$/)?.[0]
    return Boolean(extension && videoExtensions.has(extension) && Number.isInteger(file.id))
  })
  if (!videoFile || !videoFile.id || !videoFile.path) throw new Error('В раздаче не найден подходящий видеофайл.')

  const streamUrl = new URL('/stream/' + encodeURIComponent(title), torrServerUrl)
  streamUrl.searchParams.set('link', magnet)
  streamUrl.searchParams.set('index', String(videoFile.id))
  streamUrl.searchParams.set('play', '')
  const commandResult = mpv.command('loadfile', streamUrl.toString(), 'replace')
  if (commandResult < 0) throw new Error('mpv не смог открыть поток (код ' + commandResult + ').')
  return { title, fileName: videoFile.path }
})


ipcMain.handle('player:get-stats', async () => {
  const read = (name: string): unknown => {
    try { return mpv?.getRawProperty(name, 'node') ?? null }
    catch { return null }
  }
  const backend = mpv?.getBackendInfo() ?? null
  let torrServerConnected = false
  let torrServerStatus: number | null = null
  try {
    const response = await fetch(torrServerUrl, { signal: AbortSignal.timeout(800) })
    torrServerConnected = response.ok
    torrServerStatus = response.status
  } catch {
    // Diagnostics must never interrupt playback.
  }
  return {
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
    torrServer: { connected: torrServerConnected, status: torrServerStatus }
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

ipcMain.handle('jacred:search', (_event, query: unknown) => {
  if (typeof query !== 'string') {
    throw new TypeError('Поисковый запрос должен быть строкой.')
  }
  return searchJacRed(query, jacRedBaseUrl)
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
  torrServerStartup = startTorrServer()
  void torrServerStartup.catch((error: unknown) => {
    console.error('[TorrServer] Startup failed:', error)
  })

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
