import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Mpv from 'electron-libmpv'

const currentDirectory = fileURLToPath(new URL('.', import.meta.url))

let mpv: Mpv | null = null

function initializeMpv() {
  try {
    mpv = new Mpv({
      libmpvPath: join(app.getAppPath(), 'libmpv-2.dll'),
      width: 1280,
      height: 720,
      onEvent: (event) => {
        console.log('[mpv event]', event)
      }
    })

    const result = mpv.initialize({
      width: 1280,
      height: 720,
      preferGpu: true
    })

    console.log('[mpv] Initialization result:', result)
    console.log('[mpv] Backend information:', mpv.getBackendInfo())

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
    autoHideMenuBar: true,
    backgroundColor: '#101114',
    title: 'Arev',
    webPreferences: {
      preload: join(currentDirectory, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })

  window.once('ready-to-show', () => window.show())

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void window.loadFile(join(currentDirectory, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  initializeMpv()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  mpv?.destroy()
  mpv = null
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
