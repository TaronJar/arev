import { contextBridge, ipcRenderer, sharedTexture } from 'electron'

sharedTexture.setSharedTextureReceiver(async ({ importedSharedTexture }, width: number, height: number) => {
  const videoFrame = importedSharedTexture.getVideoFrame()

  try {
    const canvas = document.getElementById('mpv-canvas') as HTMLCanvasElement | null
    const context = canvas?.getContext('2d')

    if (!canvas || !context) return

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    canvas.hidden = false
    context.drawImage(videoFrame, 0, 0, width, height)
  } finally {
    videoFrame.close()
    importedSharedTexture.release()
  }
})

contextBridge.exposeInMainWorld('arev', {
  platform: process.platform,
  searchTorrents: (query: string) => ipcRenderer.invoke('jacred:search', query),
  getJacRedSettings: () => ipcRenderer.invoke('jacred:get-settings'),
  saveJacRedSettings: (url: string) => ipcRenderer.invoke('jacred:save-settings', url),
  testJacRedServer: (url: string) => ipcRenderer.invoke('jacred:test-server', url)
})
