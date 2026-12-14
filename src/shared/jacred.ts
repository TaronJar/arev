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
}
