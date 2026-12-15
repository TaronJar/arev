import type { TorrentResult } from '../../shared/jacred'
import type { TmdbCategoryId, TmdbDetails, TmdbHomeData, TmdbMedia, TmdbSeasonDetails } from '../../shared/tmdb'

export interface PlayerStatsSnapshot {
  video: { codec: unknown; decoder: unknown; width: unknown; height: unknown; fps: unknown; bitrate: unknown; pixelFormat: unknown; primaries: unknown; transfer: unknown; matrix: unknown }
  audio: { codec: unknown; sampleRate: unknown; channels: unknown }
  cache: { duration: unknown; speed: unknown; buffering: unknown; paused: unknown; details: unknown }
  frames: { decoderDropped: unknown; dropped: unknown; outputDropped: unknown }
  render: { backend: string; adapter: string | null; sharedTexture: boolean; hdrSupported: boolean; initialized: boolean } | null
  torrServer: { connected: boolean; status: number | null }
}

declare global {
  interface Window {
    arev: {
      platform: string
      minimizeWindow: () => Promise<void>
      toggleMaximizeWindow: () => Promise<boolean>
      closeWindow: () => Promise<void>
      getTmdbHome: (forceRefresh?: boolean) => Promise<TmdbHomeData>
      getTmdbCategory: (category: TmdbCategoryId, page: number) => Promise<TmdbMedia[]>
      getTmdbBrowse: (mediaType: 'movie' | 'tv') => Promise<TmdbHomeData>
      getTmdbDetails: (id: number, mediaType: 'movie' | 'tv') => Promise<TmdbDetails>
      getTmdbSimilar: (id: number, mediaType: 'movie' | 'tv') => Promise<TmdbMedia[]>
      getTmdbSeason: (id: number, seasonNumber: number) => Promise<TmdbSeasonDetails>
      searchTorrents: (query: string) => Promise<TorrentResult[]>
      getJacRedSettings: () => Promise<{ baseUrl: string }>
      saveJacRedSettings: (url: string) => Promise<{ baseUrl: string }>
      testJacRedServer: (url: string) => Promise<{ ok: boolean; baseUrl: string }>
      playTorrent: (magnet: string, title: string) => Promise<{ title: string; fileName: string }>
      stopPlayer: () => Promise<void>
      getPlayerStats: () => Promise<PlayerStatsSnapshot>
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
