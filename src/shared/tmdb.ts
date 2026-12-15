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
  genre_ids?: number[]
}

export interface TmdbGenre {
  id: number
  name: string
}

export interface TmdbDetails extends TmdbMedia {
  tagline?: string
  genres?: TmdbGenre[]
  runtime?: number | null
  episode_run_time?: number[]
  number_of_seasons?: number
  number_of_episodes?: number
  status?: string
  original_language?: string
}

export interface TmdbHomeRow {
  id: 'trending' | 'movies' | 'tv' | 'top-rated' | 'fantasy'
  title: string
  items: TmdbMedia[]
}

export type TmdbCategoryId = 'trending' | 'movies' | 'tv'

export interface TmdbHomeData {
  rows: TmdbHomeRow[]
  updatedAt: number
}


export interface TmdbSimilarResponse {
  results?: TmdbMedia[]
}
