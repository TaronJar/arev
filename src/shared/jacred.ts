export interface JacRedMetadata {
  quality?: number
  videoType?: string
  voices: string[]
  contentTypes: string[]
  sizeName?: string
  resolution?: string
  hdr?: boolean
  dolbyVision?: boolean
  hevc?: boolean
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

export interface TorrServerFile {
  id: number
  path: string
  length: number
}
