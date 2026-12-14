export interface JacRedMetadata {
  quality?: number
  videoType?: string
  voices: string[]
  contentTypes: string[]
  sizeName?: string
}

export interface TorrentResult {
  id: string
  title: string
  tracker: string
  category: string
  size: number
  seeders: number
  peers: number
  magnetUri: string
  downloadUrl: string
  infoUrl: string
  metadata: JacRedMetadata
}
