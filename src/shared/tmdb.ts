export interface TmdbMedia {
  id: number
  media_type?: 'movie' | 'tv' | 'person'
  title?: string
  name?: string
  overview?: string
  poster_path: string | null
  backdrop_path?: string | null
  release_date?: string
  first_air_date?: string
  vote_average?: number
}

export interface TmdbHomeRow {
  id: 'trending' | 'movies' | 'tv'
  title: string
  items: TmdbMedia[]
}

export interface TmdbHomeData {
  rows: TmdbHomeRow[]
  updatedAt: number
}
