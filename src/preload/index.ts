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
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggle-maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  getTmdbHome: (forceRefresh = false) => ipcRenderer.invoke('tmdb:get-home', forceRefresh),
  getTmdbCategory: (category: 'trending' | 'movies' | 'tv', page: number) => ipcRenderer.invoke('tmdb:get-category', category, page),
  getTmdbBrowse: (mediaType: 'movie' | 'tv') => ipcRenderer.invoke('tmdb:get-browse', mediaType),
  getTmdbDetails: (id: number, mediaType: 'movie' | 'tv') => ipcRenderer.invoke('tmdb:get-details', id, mediaType),
  getTmdbSimilar: (id: number, mediaType: 'movie' | 'tv') => ipcRenderer.invoke('tmdb:get-similar', id, mediaType),
  getTmdbSeason: (id: number, seasonNumber: number) => ipcRenderer.invoke('tmdb:get-season', id, seasonNumber),
  searchTorrents: (query: string, settings?: unknown, card?: unknown) => ipcRenderer.invoke('jacred:search', query, settings, card),
  getServerSettings: () => ipcRenderer.invoke('servers:get-settings'),
  saveServerSettings: (settings: unknown) => ipcRenderer.invoke('servers:save-settings', settings),
  testTorrServer: (settings: unknown) => ipcRenderer.invoke('torrserver:test', settings),
  testJacRedServer: (settings: unknown) => ipcRenderer.invoke('jacred:test-server', settings),
  addTorrent: (magnet: string, settings: unknown) => ipcRenderer.invoke('player:add-torrent', magnet, settings),
  playTorrentFile: (link: string, title: string, index: number, settings: unknown) => ipcRenderer.invoke('player:play-file', link, title, index, settings),
  playTorrent: (magnet: string, title: string, settings?: unknown) => ipcRenderer.invoke('player:play-torrent', magnet, title, settings),
  stopPlayer: () => ipcRenderer.invoke('player:stop'),
  getPlayerStats: () => ipcRenderer.invoke('player:get-stats'),
  togglePlayerPause: () => ipcRenderer.invoke('player:toggle-pause'),
  seekPlayer: (seconds: number) => ipcRenderer.invoke('player:seek', seconds),
  setPlayerVolume: (volume: number) => ipcRenderer.invoke('player:set-volume', volume),
  setPlayerTrack: (kind: 'aid' | 'sid', id: number | 'no') => ipcRenderer.invoke('player:set-track', kind, id),
  togglePlayerMute: () => ipcRenderer.invoke('player:toggle-mute'),
  setPlayerSpeed: (speed: number) => ipcRenderer.invoke('player:set-speed', speed),
  togglePlayerFullscreen: () => ipcRenderer.invoke('player:toggle-fullscreen'),
  resizePlayerSurface: (width: number, height: number) => ipcRenderer.send('player:resize', width, height),
  onPlayerEvent: (callback: (event: { type: string; reason?: string; error?: string; name?: string; value?: unknown }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { type: string; reason?: string; error?: string; name?: string; value?: unknown }) => callback(payload)
    ipcRenderer.on('player:event', listener)
    return () => ipcRenderer.removeListener('player:event', listener)
  }
})
