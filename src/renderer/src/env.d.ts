import type { TorrentResult } from '../../shared/jacred'
import type { TmdbCategoryId, TmdbDetails, TmdbHomeData, TmdbMedia, TmdbSeasonDetails } from '../../shared/tmdb'

export interface PlayerStatsSnapshot {
  video: { codec: unknown; decoder: unknown; width: unknown; height: unknown; fps: unknown; bitrate: unknown; pixelFormat: unknown; primaries: unknown; transfer: unknown; matrix: unknown }
  audio: { codec: unknown; sampleRate: unknown; channels: unknown }
  playback: { time: unknown; duration: unknown; paused: unknown; volume: unknown; muted: unknown; tracks: unknown }
  cache: { duration: unknown; speed: unknown; buffering: unknown; paused: unknown; details: unknown }
  frames: { decoderDropped: unknown; dropped: unknown; outputDropped: unknown }
  render: { backend: string; adapter: string | null; sharedTexture: boolean; hdrSupported: boolean; initialized: boolean } | null
  torrServer: { connected: boolean; status: number | null; peers: number | null }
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
      searchTorrents: (query: string, settings?: { baseUrl: string; apiKey: string }, card?: { title: string; titleOriginal: string; year: string; isSerial: boolean }) => Promise<TorrentResult[]>
      getServerSettings: () => Promise<{ jacRedUrl: string; jacRedApiKey: string; torrServerUrl: string; torrServerUsername: string; torrServerPassword: string }>
      saveServerSettings: (settings: { jacRedUrl: string; jacRedApiKey: string; torrServerUrl: string; torrServerUsername: string; torrServerPassword: string }) => Promise<{ ok: boolean }>
      testTorrServer: (settings: { baseUrl: string; username: string; password: string }) => Promise<{ ok: boolean; response: string }>
      testJacRedServer: (settings: { baseUrl: string; apiKey: string }) => Promise<{ ok: boolean; baseUrl: string; resultCount: number }>
      addTorrent: (magnet: string, settings: { baseUrl: string; username: string; password: string }) => Promise<{ hash: string; files: Array<{ id: number; path: string; length: number }> }>
      playTorrentFile: (link: string, title: string, index: number, settings: { baseUrl: string; username: string; password: string }) => Promise<{ title: string; index: number }>
      playTorrent: (magnet: string, title: string, settings?: unknown) => Promise<{ title: string; fileName: string }>
      stopPlayer: () => Promise<void>
      getPlayerStats: () => Promise<PlayerStatsSnapshot>
      togglePlayerPause: () => Promise<void>
      seekPlayer: (seconds: number) => Promise<void>
      setPlayerVolume: (volume: number) => Promise<void>
      setPlayerTrack: (kind: 'aid' | 'sid', id: number | 'no') => Promise<void>
      togglePlayerMute: () => Promise<void>
      setPlayerSpeed: (speed: number) => Promise<void>
      togglePlayerFullscreen: () => Promise<{ fullscreen: boolean }>
      resizePlayerSurface: (width: number, height: number) => void
      onPlayerEvent: (callback: (event: { type: string; reason?: string; error?: string; name?: string; value?: unknown }) => void) => () => void
    }
  }
}

export {}
