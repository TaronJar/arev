import { app, BrowserWindow, sharedTexture } from 'electron'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Mpv from 'electron-libmpv'

const currentDirectory = fileURLToPath(new URL('.', import.meta.url))

let mpv: Mpv | null = null
let mainWindow: BrowserWindow | null = null
let firstFrameLogged = false

function initializeMpv() {
  try {
    mpv = new Mpv({
      libmpvPath: join(app.getAppPath(), 'libmpv-2.dll'),
      width: 1280,
      height: 720,
      onEvent: (event) => {
        console.log('[mpv event]', event)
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

  mainWindow = window

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
  })

  window.once('ready-to-show', () => window.show())

  window.webContents.once('did-finish-load', () => {
    const testVideoUrl = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
    const result = mpv?.command('loadfile', testVideoUrl)
    console.log('[mpv] Test video load command:', result)
  })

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
