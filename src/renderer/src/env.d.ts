import type { TorrentResult } from '../../shared/jacred'

declare global {
  interface Window {
    arev: {
      platform: string
      searchTorrents: (query: string) => Promise<TorrentResult[]>
      getJacRedSettings: () => Promise<{ baseUrl: string }>
      saveJacRedSettings: (url: string) => Promise<{ baseUrl: string }>
      testJacRedServer: (url: string) => Promise<{ ok: boolean; baseUrl: string }>
      playTorrent: (magnet: string, title: string) => Promise<{ title: string; fileName: string }>
      stopPlayer: () => Promise<void>
      togglePlayerPause: () => Promise<void>
      seekPlayer: (seconds: number) => Promise<void>
      setPlayerVolume: (volume: number) => Promise<void>
      togglePlayerMute: () => Promise<void>
      setPlayerSpeed: (speed: number) => Promise<void>
      togglePlayerFullscreen: () => Promise<{ fullscreen: boolean }>
      resizePlayerSurface: (width: number, height: number) => void
      onPlayerEvent: (callback: (event: { type: string; reason?: string; error?: string; name?: string; value?: unknown }) => void) => () => void
    }
  }
}

export {}
