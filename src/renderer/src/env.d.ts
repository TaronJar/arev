import type { TorrentResult } from '../../shared/jacred'

declare global {
  interface Window {
    arev: {
      platform: string
      searchTorrents: (query: string) => Promise<TorrentResult[]>
    }
  }
}

export {}
