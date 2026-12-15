export interface TmdbMedia {
  id: number
  media_type?: 'movie' | 'tv' | 'person'
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  overview?: string
  poster_path: string | null
  backdrop_path?: string | null
  release_date?: string
  first_air_date?: string
  vote_average?: number
  genre_ids?: number[]
}
export interface TmdbGenre { id: number; name: string }
export interface TmdbPerson { id: number; name: string; character?: string; job?: string; profile_path?: string | null }
export interface TmdbVideo { id: string; key: string; name: string; site: string; type: string; official?: boolean }
export interface TmdbEpisode { id: number; episode_number: number; name: string; overview?: string; still_path?: string | null; runtime?: number | null; air_date?: string }
export interface TmdbSeason { id: number; season_number: number; name: string; episode_count: number }
export interface TmdbSeasonDetails extends TmdbSeason { episodes?: TmdbEpisode[] }
export interface TmdbDetails extends TmdbMedia {
  tagline?: string
  genres?: TmdbGenre[]
  runtime?: number | null
  episode_run_time?: number[]
  number_of_seasons?: number
  number_of_episodes?: number
  seasons?: TmdbSeason[]
  status?: string
  original_language?: string
  production_countries?: Array<{ iso_3166_1: string; name: string }>
  credits?: { cast?: TmdbPerson[]; crew?: TmdbPerson[] }
  videos?: { results?: TmdbVideo[] }
  recommendations?: { results?: TmdbMedia[] }
  release_dates?: { results?: Array<{ iso_3166_1: string; release_dates?: Array<{ certification?: string }> }> }
  content_ratings?: { results?: Array<{ iso_3166_1: string; rating?: string }> }
}
export interface TmdbHomeRow { id: TmdbCategoryId; title: string; items: TmdbMedia[] }
export type TmdbCategoryId = 'trending' | 'movies' | 'tv' | `genre:movie:${number}` | `genre:tv:${number}` | `collection:movie:${string}` | `collection:tv:${string}`
export interface TmdbHomeData { rows: TmdbHomeRow[]; updatedAt: number }
export interface TmdbSimilarResponse { results?: TmdbMedia[] }
