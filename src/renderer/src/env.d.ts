import type { TorrentResult } from '../../shared/jacred'

declare global {
  interface Window {
    arev: {
      platform: string
      searchTorrents: (query: string) => Promise<TorrentResult[]>
      getJacRedSettings: () => Promise<{ baseUrl: string }>
      saveJacRedSettings: (url: string) => Promise<{ baseUrl: string }>
      testJacRedServer: (url: string) => Promise<{ ok: boolean; status: number; baseUrl: string }>
    }
  }
}

export {}
