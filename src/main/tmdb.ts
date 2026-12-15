import { ipcMain } from 'electron'
import type { TmdbCategoryId, TmdbDetails, TmdbHomeData, TmdbHomeRow, TmdbMedia, TmdbSeasonDetails } from '../shared/tmdb'

const API_KEY = '4ef0d7355d9ffb5151e987764708ce96'
const API_MIRRORS = [
  'https://apitmdb.cub.best/3/',
  'https://apitmdb.cub.black/3/',
  'https://apitmdb.cubnotrip.top/3/'
]
const CACHE_TTL = 15 * 60 * 1000

interface TmdbListResponse {
  results?: TmdbMedia[]
}

let cachedHome: TmdbHomeData | null = null

type CachedResponse = { value: unknown; expiresAt: number }
const responseCache = new Map<string, CachedResponse>()
const inFlightRequests = new Map<string, Promise<unknown>>()
const MAX_CACHE_ENTRIES = 300

async function request<T>(path: string): Promise<T> {
  const cacheKey = path.replace(/^\/+/, '')
  const cached = responseCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value as T
  if (cached) responseCache.delete(cacheKey)
  const pending = inFlightRequests.get(cacheKey)
  if (pending) return pending as Promise<T>

  const task = (async (): Promise<T> => {
    const errors: string[] = []
    for (const mirror of API_MIRRORS) {
      const url = new URL(cacheKey, mirror)
      url.searchParams.set('api_key', API_KEY)
      url.searchParams.set('language', 'ru-RU')
      url.searchParams.set('include_adult', 'false')
      url.searchParams.set('email', '')
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(12_000) })
        if (!response.ok) {
          const body = await response.text().catch(() => '')
          const message = `HTTP ${response.status}${body ? `: ${body.slice(0, 180)}` : ''}`
          errors.push(`${new URL(mirror).host}: ${message}`)
          if (response.status >= 400 && response.status < 500 && response.status !== 429) throw new Error(message)
          continue
        }
        const value = await response.json() as T
        if (responseCache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = responseCache.keys().next().value
          if (oldestKey) responseCache.delete(oldestKey)
        }
        responseCache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL })
        return value
      } catch (error) {
        if (error instanceof Error && /^HTTP 4/.test(error.message)) throw error
        errors.push(`${new URL(mirror).host}: ${error instanceof Error ? error.message : 'network error'}`)
      }
    }
    throw new Error('Не удалось подключиться к TMDB через доступные прокси. ' + errors.join(' | '))
  })()
  inFlightRequests.set(cacheKey, task)
  try { return await task }
  finally { if (inFlightRequests.get(cacheKey) === task) inFlightRequests.delete(cacheKey) }
}

async function loadRow(
  id: TmdbHomeRow['id'],
  title: string,
  path: string
): Promise<TmdbHomeRow> {
  const response = await request<TmdbListResponse>(path)
  return {
    id,
    title,
    items: Array.isArray(response.results) ? response.results.filter((item) => item && item.media_type !== 'person' && Number.isFinite(item.id)) : []
  }
}

export async function getTmdbHome(forceRefresh = false): Promise<TmdbHomeData> {
  if (forceRefresh) responseCache.clear()
  if (!forceRefresh && cachedHome && Date.now() - cachedHome.updatedAt < CACHE_TTL) {
    return cachedHome
  }

  const rows = await Promise.all([
    loadRow('trending', 'В тренде', 'trending/all/day'),
    loadRow('movies', 'Популярные фильмы', 'movie/popular'),
    loadRow('tv', 'Популярные сериалы', 'tv/popular')
  ])

  cachedHome = { rows, updatedAt: Date.now() }
  return cachedHome
}

export async function getTmdbCategory(category: TmdbCategoryId, page: number): Promise<TmdbMedia[]> {
  if (!Number.isSafeInteger(page) || page < 1 || page > 500) {
    throw new Error('Некорректный номер страницы каталога.')
  }

  let path: string
  let mediaType: 'movie' | 'tv' | undefined
  if (category.startsWith('collection:movie:') || category.startsWith('collection:tv:')) {
    const [, kind, collection] = category.split(':')
    const allowed = kind === 'movie' ? ['popular', 'now_playing', 'top_rated'] : ['popular', 'airing_today', 'top_rated']
    if ((kind !== 'movie' && kind !== 'tv') || !allowed.includes(collection)) throw new Error('Некорректная подборка каталога.')
    mediaType = kind
    path = `${kind}/${collection}?page=${page}`
  } else if (category.startsWith('genre:movie:') || category.startsWith('genre:tv:')) {
    const [, kind, rawGenre] = category.split(':')
    const genreId = Number(rawGenre)
    if ((kind !== 'movie' && kind !== 'tv') || !Number.isSafeInteger(genreId) || genreId <= 0) {
      throw new Error('Некорректная категория жанра.')
    }
    mediaType = kind
    path = `discover/${kind}?with_genres=${genreId}&sort_by=popularity.desc&page=${page}`
  } else {
    if (category !== 'trending' && category !== 'movies' && category !== 'tv') {
      throw new Error('Неизвестная категория TMDB.')
    }
    const paths: Record<'trending' | 'movies' | 'tv', string> = {
      trending: `trending/all/day?page=${page}`,
      movies: `movie/popular?page=${page}`,
      tv: `tv/popular?page=${page}`
    }
    path = paths[category]
    mediaType = category === 'tv' ? 'tv' : category === 'movies' ? 'movie' : undefined
  }
  const response = await request<TmdbListResponse>(path)
  return Array.isArray(response.results)
    ? response.results
      .filter((item) => item && item.media_type !== 'person' && Number.isFinite(item.id))
      .map((item) => ({ ...item, media_type: item.media_type || mediaType }))
    : []
}

export async function getTmdbBrowse(mediaType: 'movie' | 'tv'): Promise<TmdbHomeData> {
  const baseRows = mediaType === 'movie'
    ? [
        { id: 'collection:movie:popular' as TmdbCategoryId, title: 'Популярные фильмы', path: 'movie/popular' },
        { id: 'collection:movie:now_playing' as TmdbCategoryId, title: 'Сейчас в кино', path: 'movie/now_playing' },
        { id: 'collection:movie:top_rated' as TmdbCategoryId, title: 'Лучшие фильмы', path: 'movie/top_rated' }
      ]
    : [
        { id: 'collection:tv:popular' as TmdbCategoryId, title: 'Популярные сериалы', path: 'tv/popular' },
        { id: 'collection:tv:airing_today' as TmdbCategoryId, title: 'Сейчас в эфире', path: 'tv/airing_today' },
        { id: 'collection:tv:top_rated' as TmdbCategoryId, title: 'Лучшие сериалы', path: 'tv/top_rated' }
      ]
  const genres = mediaType === 'movie'
    ? [
        [28, 'Боевики'], [12, 'Приключения'], [16, 'Мультфильмы'], [35, 'Комедии'],
        [80, 'Криминал'], [99, 'Документальные'], [18, 'Драмы'], [10751, 'Семейные'],
        [14, 'Фэнтези'], [36, 'Исторические'], [27, 'Ужасы'], [10402, 'Музыкальные'],
        [9648, 'Детективы'], [10749, 'Мелодрамы'], [878, 'Фантастика'],
        [53, 'Триллеры'], [10752, 'Военные'], [37, 'Вестерны']
      ] as const
    : [
        [10759, 'Боевики и приключения'], [16, 'Мультсериалы'], [35, 'Комедии'],
        [80, 'Криминал'], [99, 'Документальные'], [18, 'Драмы'], [10751, 'Семейные'],
        [10762, 'Детские'], [9648, 'Детективы'], [10763, 'Новости'],
        [10764, 'Реалити'], [10765, 'Фантастика и фэнтези'], [10766, 'Мыльные оперы'],
        [10767, 'Ток-шоу'], [10768, 'Военные и политические'], [37, 'Вестерны']
      ] as const
  const rows = [
    ...baseRows,
    ...genres.map(([id, title]) => ({
      id: `genre:${mediaType}:${id}` as TmdbCategoryId,
      title,
      path: `discover/${mediaType}?with_genres=${id}&sort_by=popularity.desc`
    }))
  ]

  const loadedRows = await Promise.all(rows.map(async (row) => {
    const response = await request<TmdbListResponse>(row.path)
    return {
      id: row.id,
      title: row.title,
      items: Array.isArray(response.results)
        ? response.results.filter((item) => item && Number.isFinite(item.id)).map((item) => ({ ...item, media_type: mediaType }))
        : []
    }
  }))
  return { rows: loadedRows, updatedAt: Date.now() }
}

export async function getTmdbDetails(id: number, mediaType: 'movie' | 'tv'): Promise<TmdbDetails> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Некорректный идентификатор фильма или сериала.')
  }

  return request<TmdbDetails>(`${mediaType}/${id}?append_to_response=credits,videos,recommendations,${mediaType === 'movie' ? 'release_dates' : 'content_ratings'}`)
}

export async function getTmdbSeason(id: number, seasonNumber: number): Promise<TmdbSeasonDetails> {
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(seasonNumber) || seasonNumber < 0) throw new Error('Некорректный номер сезона.')
  return request<TmdbSeasonDetails>(`tv/${id}/season/${seasonNumber}`)
}
export async function getTmdbSimilar(id: number, mediaType: 'movie' | 'tv'): Promise<TmdbMedia[]> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Некорректный идентификатор фильма или сериала.')
  }

  const response = await request<TmdbListResponse>(`${mediaType}/${id}/similar`)
  return Array.isArray(response.results)
    ? response.results
      .filter((item) => item && Number.isFinite(item.id))
      .map((item) => ({ ...item, media_type: mediaType }))
    : []
}

ipcMain.handle('tmdb:get-home', (_event, forceRefresh: unknown) => getTmdbHome(forceRefresh === true))
ipcMain.handle('tmdb:get-category', (_event, category: unknown, page: unknown) => {
  const validBaseCategory = category === 'trending' || category === 'movies' || category === 'tv'
  const validGenreCategory = typeof category === 'string' && /^genre:(movie|tv):\\d+$/.test(category)
  const validCollectionCategory = typeof category === 'string' && /^collection:(movie|tv):(popular|now_playing|airing_today|top_rated)$/.test(category)
  if (!validBaseCategory && !validGenreCategory && !validCollectionCategory) {
    throw new Error('Неизвестная категория TMDB.')
  }
  return getTmdbCategory(category as TmdbCategoryId, Number(page))
})
ipcMain.handle('tmdb:get-browse', (_event, mediaType: unknown) => {
  if (mediaType !== 'movie' && mediaType !== 'tv') throw new Error('Неизвестный тип каталога TMDB.')
  return getTmdbBrowse(mediaType)
})
ipcMain.handle('tmdb:get-details', (_event, id: unknown, mediaType: unknown) => {
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    throw new Error('Неизвестный тип материала TMDB.')
  }
  return getTmdbDetails(Number(id), mediaType)
})
ipcMain.handle('tmdb:get-season', (_event, id: unknown, seasonNumber: unknown) => getTmdbSeason(Number(id), Number(seasonNumber)))
ipcMain.handle('tmdb:get-similar', (_event, id: unknown, mediaType: unknown) => {
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    throw new Error('Неизвестный тип материала TMDB.')
  }
  return getTmdbSimilar(Number(id), mediaType)
})
