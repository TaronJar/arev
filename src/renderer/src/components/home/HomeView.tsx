import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent as ReactMouseEvent, WheelEvent } from 'react'
import {
  ChevronLeft,
  ArrowLeft,
  ChevronRight,
  Info,
  LoaderCircle,
  BookmarkCheck,
  BookmarkPlus,
  Play,
  Search,
  X,
  Minus,
  Square,
  X as CloseIcon,
  Settings,
  Pause,
  Volume2,
  Maximize,
  SkipForward
} from 'lucide-react'
import type { TmdbCategoryId, TmdbDetails, TmdbEpisode, TmdbHomeData, TmdbMedia, TmdbSeasonDetails } from '../../../../shared/tmdb'
import type { TorrentResult } from '../../../../shared/jacred'
import './home.css'

const IMAGE_BASE = 'https://image.tmdb.org/t/p/'
const backdropUrl = (path?: string | null) => path ? IMAGE_BASE + 'original' + path : ''
const cardUrl = (path?: string | null) => path ? IMAGE_BASE + 'w500' + path : ''
const profileUrl = (path?: string | null) => path ? IMAGE_BASE + 'w185' + path : ''
const stillUrl = (path?: string | null) => path ? IMAGE_BASE + 'w500' + path : ''

function certification(details: TmdbDetails | null, mediaType: 'movie' | 'tv') {
  if (!details) return ''
  if (mediaType === 'movie') {
    const releases = details.release_dates?.results || []
    const country = releases.find((entry) => entry.iso_3166_1 === 'CA') || releases.find((entry) => entry.iso_3166_1 === 'US') || releases.find((entry) => entry.iso_3166_1 === 'RU')
    return country?.release_dates?.find((entry) => entry.certification)?.certification || ''
  }
  const ratings = details.content_ratings?.results || []
  return ratings.find((entry) => entry.iso_3166_1 === 'CA')?.rating || ratings.find((entry) => entry.iso_3166_1 === 'US')?.rating || ratings.find((entry) => entry.iso_3166_1 === 'RU')?.rating || ''
}

type Shelf = {
  id: TmdbCategoryId
  title: string
  items: TmdbMedia[]
}

type HoverOrigin = 'left' | 'center' | 'right'

function mediaTitle(item: TmdbMedia) {
  return item.title || item.name || 'Без названия'
}

function releaseYear(item: TmdbMedia) {
  const date = item.release_date || item.first_air_date
  return date ? date.slice(0, 4) : ''
}
function torrentResolution(torrent: TorrentResult) {
  const raw = torrent.metadata.resolution || torrent.title.match(/2160p|4k|1080p|720p/i)?.[0]?.toLowerCase()
  return raw === '4k' ? '2160p' : raw
}

function savedKey(item: TmdbMedia) {
  return `${item.media_type === 'tv' || item.name ? 'tv' : 'movie'}:${item.id}`
}

function readSavedList() {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('arev:my-list') || '[]')
    const entries = Array.isArray(value) ? value : []
    return {
      items: entries.filter((entry): entry is TmdbMedia => Boolean(entry && typeof entry === 'object' && typeof (entry as TmdbMedia).id === 'number')),
      legacyKeys: entries.filter((entry): entry is string => typeof entry === 'string' && /^(movie|tv):\\d+$/.test(entry))
    }
  } catch {
    return { items: [] as TmdbMedia[], legacyKeys: [] as string[] }
  }
}

function MovieCard({ item, onSelect, origin, onActivate, isSaved = false, onToggleSaved }: {
  item: TmdbMedia
  onSelect: (item: TmdbMedia) => void
  origin: HoverOrigin
  onActivate: (event: ReactMouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>) => void
  isSaved?: boolean
  onToggleSaved?: (item: TmdbMedia) => void
}) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const imagePath = item.poster_path

  return (
    <div className="movie-card-wrap">
    <button
      className={`movie-card movie-card--origin-${origin}`}
      onClick={() => onSelect(item)}
      onPointerEnter={(event) => {
        onActivate(event)
        const mediaType = item.media_type === 'tv' || item.name ? 'tv' : 'movie'
        void window.arev.getTmdbDetails(item.id, mediaType).catch(() => undefined)
      }}
      onFocus={(event) => {
        onActivate(event)
        const mediaType = item.media_type === 'tv' || item.name ? 'tv' : 'movie'
        void window.arev.getTmdbDetails(item.id, mediaType).catch(() => undefined)
      }}
    >
      <div className="movie-card__visual">
        {!imageLoaded && !imageFailed && <span className="movie-card__image-skeleton" />}
        {imagePath && !imageFailed ? (
          <img
            className={imageLoaded ? 'is-loaded' : ''}
            src={cardUrl(imagePath)}
            alt=""
            loading="lazy"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="movie-card__fallback"><span>{mediaTitle(item)}</span></div>
        )}
        <div className="movie-card__shade" />
        <div className="movie-card__meta">
          <span className="movie-card__name">{mediaTitle(item)}</span>
          <span className="movie-card__year">{releaseYear(item)}{item.vote_average ? ` · ★ ${item.vote_average.toFixed(1)}` : ''}</span>
        </div>
      </div>
    </button>
    {onToggleSaved && <button className="movie-card__save" aria-label={isSaved ? 'Убрать из моего списка' : 'Добавить в мой список'} title={isSaved ? 'Убрать из моего списка' : 'Добавить в мой список'} onClick={() => onToggleSaved(item)}>{isSaved ? <BookmarkCheck size={17} /> : <BookmarkPlus size={17} />}</button>}
    </div>
  )
}

function MovieRow({ shelf, onSelect, onViewAll, savedKeys, onToggleSaved }: { shelf: Shelf; onSelect: (item: TmdbMedia) => void; onViewAll: (shelf: Shelf) => void; savedKeys: Set<string>; onToggleSaved: (item: TmdbMedia) => void }) {
  const railRef = useRef<HTMLDivElement>(null)

  const getHoverOrigin = (event: ReactMouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>): HoverOrigin => {
    const rail = railRef.current
    if (!rail) return 'center'

    const cardRect = event.currentTarget.getBoundingClientRect()
    const railRect = rail.getBoundingClientRect()
    const edgeZone = Math.min(cardRect.width * 0.35, 100)

    if (cardRect.left - railRect.left < edgeZone) return 'left'
    if (railRect.right - cardRect.right < edgeZone) return 'right'
    return 'center'
  }

  const move = (direction: -1 | 1) => {
    if (!railRef.current) return
    railRef.current.scrollBy({ left: direction * railRef.current.clientWidth * 0.82, behavior: 'smooth' })
  }

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.shiftKey || !railRef.current) return
    event.preventDefault()
    railRef.current.scrollLeft += event.deltaY || event.deltaX
  }

  return (
    <section className="movie-row">
      <div className="movie-row__heading">
        <div className="movie-row__heading-title">
          <h2>{shelf.title}</h2>
          <button className="movie-row__view-all" onClick={() => onViewAll(shelf)}>Смотреть всё</button>
        </div>
        <div className="movie-row__arrows">
          <button aria-label="Прокрутить влево" onClick={() => move(-1)}><ChevronLeft /></button>
          <button aria-label="Прокрутить вправо" onClick={() => move(1)}><ChevronRight /></button>
        </div>
      </div>
      <div className="movie-row__viewport">
        <div className="movie-row__rail" ref={railRef} onWheel={handleWheel}>
          {shelf.items.map((item) => (
            <MovieCard
              key={item.id + (item.media_type || '')}
              item={item}
              onSelect={onSelect}
              origin="center"
              isSaved={savedKeys.has(savedKey(item))}
              onToggleSaved={onToggleSaved}
              onActivate={(event) => {
                const origin = getHoverOrigin(event)
                event.currentTarget.dataset.hoverOrigin = origin
              }}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function SkeletonRow({ title }: { title: string }) {
  return (
    <section className="movie-row movie-row--skeleton">
      <div className="movie-row__heading"><h2>{title}</h2></div>
      <div className="skeleton-rail">
        {Array.from({ length: 5 }, (_, index) => <span className="skeleton-card" key={index} />)}
      </div>
    </section>
  )
}

function formatTime(seconds: number) { return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') }
function getTrackOptions(tracks: unknown, type: 'audio' | 'sub') {
  if (!Array.isArray(tracks)) return <option value={type === 'audio' ? 1 : 'no'}>{type === 'audio' ? 'По умолчанию' : 'Нет дорожек'}</option>
  const filtered = tracks.filter((track) => track && typeof track === 'object' && (track as { type?: string }).type === type) as Array<{ id?: number; lang?: string; title?: string }>
  return filtered.map((track) => <option key={track.id} value={track.id}>{[track.lang, track.title].filter(Boolean).join(' · ') || type + ' ' + track.id}</option>)
}

export default function HomeView() {
  const [data, setData] = useState<TmdbHomeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const tabScrollPositions = useRef<Record<'home' | 'movies' | 'tv' | 'list', number>>({ home: 0, movies: 0, tv: 0, list: 0 })
  const [heroIndex, setHeroIndex] = useState(0)
  const [heroHovered, setHeroHovered] = useState(false)
  const [previousHeroIndex, setPreviousHeroIndex] = useState<number | null>(null)
  const [activeCategory, setActiveCategory] = useState<{ id: TmdbCategoryId; title: string } | null>(null)
  const [categoryItems, setCategoryItems] = useState<TmdbMedia[]>([])
  const [categoryPage, setCategoryPage] = useState(0)
  const [categoryHasMore, setCategoryHasMore] = useState(true)
  const [categoryLoading, setCategoryLoading] = useState(false)
  const [categoryError, setCategoryError] = useState('')
  const categoryRequestId = useRef(0)
  const categoryLoadSentinelRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<TmdbMedia | null>(null)
  type NavigationEntry = { type: 'root'; scrollTop: number } | { type: 'details'; item: TmdbMedia; scrollTop: number } | { type: 'category'; category: { id: TmdbCategoryId; title: string }; scrollTop: number } | { type: 'torrents'; item: TmdbMedia; scrollTop: number }
  const navigationStack = useRef<NavigationEntry[]>([{ type: 'root', scrollTop: 0 }])
  const [navigationDepth, setNavigationDepth] = useState(0)
  const [details, setDetails] = useState<TmdbDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsBackdropLoaded, setDetailsBackdropLoaded] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [similar, setSimilar] = useState<TmdbMedia[]>([])
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similarError, setSimilarError] = useState('')
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null)
  const [seasonDetails, setSeasonDetails] = useState<TmdbSeasonDetails | null>(null)
  const [seasonLoading, setSeasonLoading] = useState(false)
  const [seasonError, setSeasonError] = useState('')
  const [savedItems, setSavedItems] = useState<TmdbMedia[]>(() => readSavedList().items)
  const [legacySavedKeys, setLegacySavedKeys] = useState<string[]>(() => readSavedList().legacyKeys)
  const legacyMigrationStarted = useRef(false)
  const [activeTab, setActiveTab] = useState<'home' | 'movies' | 'tv' | 'list'>('home')
  const [browseData, setBrowseData] = useState<TmdbHomeData | null>(null)
  const [browseMediaType, setBrowseMediaType] = useState<'movie' | 'tv' | null>(null)
  const [browseLoading, setBrowseLoading] = useState(false)
  const [browseError, setBrowseError] = useState('')
  const browseRequestId = useRef(0)
  const [detailsClosing, setDetailsClosing] = useState(false)
  const [torrentResults, setTorrentResults] = useState<TorrentResult[]>([])
  const [torrentLoading, setTorrentLoading] = useState(false)
  const [torrentError, setTorrentError] = useState('')
  const [torrentSearchOpen, setTorrentSearchOpen] = useState(false)
  const [torrentSearchText, setTorrentSearchText] = useState('')
  const [qualityFilter, setQualityFilter] = useState('all')
  const [voiceFilter, setVoiceFilter] = useState('all')
  const [torrentSort, setTorrentSort] = useState<'desc' | 'asc'>('desc')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const defaultServers = { jacRedUrl: 'http://127.0.0.1:9117', jacRedApiKey: '', torrServerUrl: 'http://127.0.0.1:8090', torrServerUsername: '', torrServerPassword: '' }
  type ServerSettings = typeof defaultServers
  const [serverSettings, setServerSettings] = useState<ServerSettings>(() => {
    try { return { ...defaultServers, ...JSON.parse(localStorage.getItem('arev:servers') || '{}') } }
    catch { return defaultServers }
  })
  const [serverTest, setServerTest] = useState('')
  const [torrentHash, setTorrentHash] = useState('')
  const [torrentFiles, setTorrentFiles] = useState<Array<{ id: number; path: string; length: number }>>([])
  const [activeTorrent, setActiveTorrent] = useState<TorrentResult | null>(null)
  const [playerActive, setPlayerActive] = useState(false)
  const [playerStats, setPlayerStats] = useState<Awaited<ReturnType<typeof window.arev.getPlayerStats>> | null>(null)
  const [playerHudVisible, setPlayerHudVisible] = useState(true)
  const [playerVolume, setPlayerVolume] = useState(100)
  const [playerSeek, setPlayerSeek] = useState(0)
  const [isSeeking, setIsSeeking] = useState(false)
  const playerHideTimer = useRef<number | null>(null)
  const autoNextEpisode = useRef<string>('')
  const detailsRequestId = useRef(0)
  const seasonRequestId = useRef(0)
  const detailsCloseTimer = useRef<number | null>(null)

  const loadHome = async (forceRefresh = false) => {
    setLoading(true)
    setError('')
    try {
      setData(await window.arev.getTmdbHome(forceRefresh))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить каталог.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadHome()
  }, [])

  useEffect(() => {
    if (localStorage.getItem('arev:servers')) return
    void window.arev.getServerSettings().then((saved) => {
      setServerSettings({
        jacRedUrl: saved.jacRedUrl || defaultServers.jacRedUrl,
        jacRedApiKey: saved.jacRedApiKey || '',
        torrServerUrl: saved.torrServerUrl || defaultServers.torrServerUrl,
        torrServerUsername: saved.torrServerUsername || '',
        torrServerPassword: saved.torrServerPassword || ''
      })
    }).catch(() => undefined)
  }, [])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return
    const onScroll = () => setScrolled(container.scrollTop > 24)
    onScroll()
    container.addEventListener('scroll', onScroll, { passive: true })
    return () => container.removeEventListener('scroll', onScroll)
  }, [])

  const catalogData = activeTab === 'home' ? data : browseMediaType === (activeTab === 'movies' ? 'movie' : 'tv') ? browseData : null
  const shelves = useMemo<Shelf[]>(() => {
    if (!catalogData || activeTab === 'list') return []
    return catalogData.rows.map((row) => ({ id: row.id, title: row.title, items: row.items }))
  }, [catalogData, activeTab])

  const heroSlides = useMemo(() => {
    if (activeTab === 'list') return []
    const sourceRows = activeTab === 'home' ? catalogData?.rows.filter((row) => row.id === 'trending') || [] : catalogData?.rows.slice(0, 1) || []
    return sourceRows.flatMap((row) => row.items)
      .filter((item) => (activeTab === 'movies' ? item.media_type === 'movie' : activeTab === 'tv' ? item.media_type === 'tv' : item.media_type === 'movie') && Boolean(item.backdrop_path))
      .slice(0, 5)
  }, [catalogData, activeTab])
  const activeHeroIndex = heroSlides.length ? heroIndex % heroSlides.length : 0
  const hero = heroSlides[activeHeroIndex]
  const heroSlideKeys = useMemo(() => new Set(
    heroSlides.map(savedKey)
  ), [heroSlides])

  useEffect(() => {
    if (activeTab !== 'movies' && activeTab !== 'tv') return
    const mediaType = activeTab === 'movies' ? 'movie' : 'tv'
    if (browseMediaType === mediaType && browseData) return
    const requestId = ++browseRequestId.current
    setBrowseLoading(true)
    setBrowseError('')
    window.arev.getTmdbBrowse(mediaType).then((result) => {
      if (requestId !== browseRequestId.current) return
      setBrowseData(result)
      setBrowseMediaType(mediaType)
    }).catch((cause) => {
      if (requestId !== browseRequestId.current) return
      setBrowseError(cause instanceof Error ? cause.message : 'Не удалось загрузить каталог.')
    }).finally(() => {
      if (requestId === browseRequestId.current) setBrowseLoading(false)
    })
    return () => { browseRequestId.current += 1 }
  }, [activeTab, browseMediaType, browseData])
  
  useEffect(() => {
    setHeroIndex(0)
    setPreviousHeroIndex(null)
  }, [data, activeTab])

  const heroTransitionTimeout = useRef<number | null>(null)
  const changeHero = useCallback((nextIndex: number) => {
    if (!heroSlides.length || nextIndex === activeHeroIndex) return
    setPreviousHeroIndex(activeHeroIndex)
    setHeroIndex(nextIndex)
    if (heroTransitionTimeout.current !== null) window.clearTimeout(heroTransitionTimeout.current)
    heroTransitionTimeout.current = window.setTimeout(() => setPreviousHeroIndex(null), 520)
  }, [activeHeroIndex, heroSlides.length])

  useEffect(() => {
    if (heroSlides.length < 2 || heroHovered || selected || searchFocused || search.trim()) return
    const interval = window.setInterval(() => {
      changeHero((activeHeroIndex + 1) % heroSlides.length)
    }, 8000)
    return () => window.clearInterval(interval)
  }, [heroSlides.length, heroHovered, selected, searchFocused, search, activeHeroIndex, changeHero])

  useEffect(() => {
    if (!hero) return
    const next = heroSlides[(activeHeroIndex + 1) % heroSlides.length]
    if (!next?.backdrop_path) return
    const preload = new Image()
    preload.src = backdropUrl(next.backdrop_path)
  }, [heroSlides, activeHeroIndex, hero])

  const visibleShelves = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru')

    return shelves
      .map((shelf, index) => {
        const items = shelf.items.filter((item) => {
          const mediaType = item.media_type || (item.name ? 'tv' : 'movie')
          const itemKey = `${mediaType}:${item.id}`
          const isHeroDuplicate = (shelf.id === 'trending' || (activeTab !== 'home' && index === 0)) && heroSlideKeys.has(itemKey)
          const matchesType = activeTab === 'movies' ? mediaType === 'movie' : activeTab === 'tv' ? mediaType === 'tv' : true
          const matchesSearch = !query || mediaTitle(item).toLocaleLowerCase('ru').includes(query)
          return matchesType && !isHeroDuplicate && matchesSearch
        })
        return { ...shelf, items }
      })
      .filter((shelf) => shelf.items.length > 0)
  }, [shelves, search, heroSlideKeys, activeTab])

  const loadCategoryPage = async (category: TmdbCategoryId, page: number, append: boolean) => {
    const requestId = ++categoryRequestId.current
    setCategoryLoading(true)
    setCategoryError('')
    try {
      const items = await window.arev.getTmdbCategory(category, page)
      if (requestId !== categoryRequestId.current) return
      setCategoryItems((current) => {
        if (!append) return items
        const known = new Set(current.map((item) => `${item.media_type || (item.name ? 'tv' : 'movie')}:${item.id}`))
        return [...current, ...items.filter((item) => {
          const key = `${item.media_type || (item.name ? 'tv' : 'movie')}:${item.id}`
          if (known.has(key)) return false
          known.add(key)
          return true
        })]
      })
      setCategoryPage(page)
      setCategoryHasMore(items.length >= 20 && page < 500)
    } catch (cause) {
      if (requestId !== categoryRequestId.current) return
      setCategoryError(cause instanceof Error ? cause.message : 'Не удалось загрузить категорию.')
    } finally {
      if (requestId === categoryRequestId.current) setCategoryLoading(false)
    }
  }

  const openCategory = (shelf: Pick<Shelf, 'id' | 'title'>, fromHistory = false) => {
    if (!fromHistory) {
      const current = navigationStack.current[navigationStack.current.length - 1]
      if (current) current.scrollTop = scrollContainerRef.current?.scrollTop || 0
      navigationStack.current.push({ type: 'category', category: { id: shelf.id, title: shelf.title }, scrollTop: 0 })
      setNavigationDepth(navigationStack.current.length - 1)
      window.history.pushState({ arevCategory: { id: shelf.id, title: shelf.title } }, '', `#/category/${shelf.id}`)
    }
    setActiveCategory({ id: shelf.id, title: shelf.title })
    setCategoryItems([])
    setCategoryPage(0)
    setCategoryHasMore(true)
    setCategoryError('')
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0
    void loadCategoryPage(shelf.id, 1, false)
  }

  const loadMoreCategory = useCallback(() => {
    if (!activeCategory || categoryLoading || !categoryHasMore || categoryError) return
    void loadCategoryPage(activeCategory.id, categoryPage + 1, true)
  }, [activeCategory, categoryLoading, categoryHasMore, categoryError, categoryPage])

  useEffect(() => {
    const sentinel = categoryLoadSentinelRef.current
    const root = scrollContainerRef.current
    if (!activeCategory || selected || !sentinel || !root || categoryLoading || !categoryHasMore || categoryError) return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMoreCategory()
    }, {
      root,
      rootMargin: '600px 0px',
      threshold: 0
    })

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [activeCategory, selected, categoryLoading, categoryHasMore, categoryError, loadMoreCategory])

  const openDetails = async (item: TmdbMedia, fromHistory = false) => {
    const mediaType = item.media_type === 'tv' || item.name ? 'tv' : 'movie'
    const current = navigationStack.current[navigationStack.current.length - 1]
    if (!fromHistory) {
      if (current?.type === 'details' && current.item.id === item.id && (current.item.media_type || (current.item.name ? 'tv' : 'movie')) === mediaType) return
      if (current) current.scrollTop = scrollContainerRef.current?.scrollTop || 0
      navigationStack.current.push({ type: 'details', item, scrollTop: 0 })
      setNavigationDepth(navigationStack.current.length - 1)
      window.history.pushState({ arevDetails: item }, '', `#/details/${mediaType}/${item.id}`)
    }
    const requestId = ++detailsRequestId.current
    if (detailsCloseTimer.current !== null) window.clearTimeout(detailsCloseTimer.current)
    setDetailsClosing(false)
    setSelected(item)
    setDetails(null)
    setDetailsError('')
    setDetailsLoading(true)
    setDetailsBackdropLoaded(false)
    setSimilar([])
    setSimilarError('')
    setSimilarLoading(true)
    seasonRequestId.current += 1
    setSelectedSeason(null)
    setSeasonDetails(null)
    setSeasonError('')
    setTorrentResults([])
    setTorrentError('')
    setTorrentSearchOpen(false)
    setTorrentFiles([])
    setTorrentLoading(false)

    const [detailsResult, similarResult] = await Promise.allSettled([
      window.arev.getTmdbDetails(item.id, mediaType),
      window.arev.getTmdbSimilar(item.id, mediaType)
    ])

    if (requestId !== detailsRequestId.current) return

    if (detailsResult.status === 'fulfilled') {
      setDetails(detailsResult.value)
    } else {
      setDetailsError(detailsResult.reason instanceof Error ? detailsResult.reason.message : 'Не удалось загрузить описание.')
    }
    setDetailsLoading(false)

    if (detailsResult.status === 'fulfilled' && detailsResult.value.recommendations?.results?.length) {
      setSimilar(detailsResult.value.recommendations.results.filter((entry) => entry.id !== item.id).slice(0, 12).map((entry) => ({ ...entry, media_type: mediaType })))
    } else if (similarResult.status === 'fulfilled') {
      setSimilar(similarResult.value.filter((entry) => entry.id !== item.id).slice(0, 12))
    } else {
      setSimilarError(similarResult.reason instanceof Error ? similarResult.reason.message : 'Не удалось загрузить рекомендации.')
    }
    setSimilarLoading(false)
  }

  const goBack = () => {
    if (navigationStack.current.length <= 1) return
    window.history.back()
  }

  const closeDetails = goBack


  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      if (navigationStack.current.length > 1) navigationStack.current.pop()
      const previous = navigationStack.current[navigationStack.current.length - 1] || { type: 'root' as const, scrollTop: 0 }
      setNavigationDepth(navigationStack.current.length - 1)
      detailsRequestId.current += 1
      categoryRequestId.current += 1
      setDetailsClosing(false)
      setTorrentResults([])
      setTorrentError('')
      if (previous.type === 'details' || previous.type === 'torrents') {
        setTorrentSearchOpen(false)
        setActiveCategory(null)
        void openDetails(previous.item, true)
        window.requestAnimationFrame(() => { if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = previous.scrollTop })
      } else if (previous.type === 'category') {
        setTorrentSearchOpen(false)
        setSelected(null)
        setDetails(null)
        setSimilar([])
        setActiveCategory(previous.category)
        window.requestAnimationFrame(() => { if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = previous.scrollTop })
      } else {
        setTorrentSearchOpen(false)
        setSelected(null)
        setDetails(null)
        setSimilar([])
        setActiveCategory(null)
        const state = event.state as { arevRootTab?: 'home' | 'movies' | 'tv' | 'list' } | null
        if (state?.arevRootTab) setActiveTab(state.arevRootTab)
        window.requestAnimationFrame(() => { if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = previous.scrollTop || 0 })
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])


  useEffect(() => {
    if (!legacySavedKeys.length || legacyMigrationStarted.current) return
    legacyMigrationStarted.current = true
    Promise.all(legacySavedKeys.map(async (key) => {
      const [kind, rawId] = key.split(':')
      const id = Number(rawId)
      try {
        const details = await window.arev.getTmdbDetails(id, kind === 'tv' ? 'tv' : 'movie')
        return { key, item: { ...details, media_type: kind as 'movie' | 'tv' } as TmdbMedia, failed: false }
      } catch {
        return { key, item: null, failed: true }
      }
    })).then((results) => {
      const migrated = results.flatMap((result) => result.item ? [result.item] : [])
      const failed = results.filter((result) => result.failed).map((result) => result.key)
      setSavedItems((current) => {
        const known = new Set(current.map(savedKey))
        return [...current, ...migrated.filter((item) => !known.has(savedKey(item)))]
      })
      setLegacySavedKeys(failed)
    })
  }, [legacySavedKeys])

  useEffect(() => {
    try {
      localStorage.setItem('arev:my-list', JSON.stringify([...savedItems, ...legacySavedKeys]))
    } catch {
      // Storage can be unavailable in restricted environments.
    }
  }, [savedItems, legacySavedKeys])

  const savedKeys = useMemo(() => new Set(savedItems.map(savedKey)), [savedItems])
  const toggleSavedItem = (item: TmdbMedia) => {
    const key = savedKey(item)
    setSavedItems((current) => current.some((entry) => savedKey(entry) === key)
      ? current.filter((entry) => savedKey(entry) !== key)
      : [...current, item])
  }
  const [myListFilter, setMyListFilter] = useState<'all' | 'movie' | 'tv'>('all')
  const filteredSavedItems = savedItems.filter((item) => myListFilter === 'all' || (myListFilter === 'tv' ? savedKey(item).startsWith('tv:') : savedKey(item).startsWith('movie:')))
  const selectedKey = selected ? savedKey(selected) : ''
  const isSaved = Boolean(selectedKey && savedKeys.has(selectedKey))
  const mediaType: 'movie' | 'tv' = selected && (selected.media_type === 'tv' || Boolean(selected.name)) ? 'tv' : 'movie'
  const mediaDetails = details || selected!
  const ageRating = certification(details, mediaType)
  const trailer = details?.videos?.results?.find((video) => video.site === 'YouTube' && video.type === 'Trailer' && video.key)
  const director = details?.credits?.crew?.find((person) => person.job === 'Director') || details?.credits?.crew?.find((person) => person.job === 'Creator')
  const mainCast = details?.credits?.cast?.slice(0, 12) || []
  const seasons = details?.seasons || []
  const toggleSaved = () => {
    if (!selected) return
    toggleSavedItem(details || selected)
  }

  const loadSeason = async (seasonNumber: number) => {
    if (!selected) return
    const selectedId = selected.id
    const requestId = ++seasonRequestId.current
    setSelectedSeason(seasonNumber)
    setSeasonDetails(null)
    setSeasonLoading(true)
    setSeasonError('')
    try {
      const result = await window.arev.getTmdbSeason(selectedId, seasonNumber)
      if (requestId === seasonRequestId.current && selectedId === selected?.id) setSeasonDetails(result)
    } catch (cause) {
      if (requestId !== seasonRequestId.current) return
      setSeasonError(cause instanceof Error ? cause.message : 'Не удалось загрузить серии сезона.')
      setSeasonDetails(null)
    } finally {
      if (requestId === seasonRequestId.current) setSeasonLoading(false)
    }
  }

  useEffect(() => {
    if (!selected || !details || (selected.media_type !== 'tv' && !selected.name)) return
    const firstSeason = details.seasons?.find((season) => season.season_number > 0) || details.seasons?.[0]
    if (firstSeason) void loadSeason(firstSeason.season_number)
  }, [selected?.id, details?.id])

  const settingsForTorr = { baseUrl: serverSettings.torrServerUrl, username: serverSettings.torrServerUsername, password: serverSettings.torrServerPassword }
  const persistServers = (next = serverSettings) => {
    setServerSettings(next)
    localStorage.setItem('arev:servers', JSON.stringify(next))
    void window.arev.saveServerSettings(next).catch((cause) => setServerTest(cause instanceof Error ? cause.message : 'Не удалось сохранить настройки.'))
  }
  const testServers = async (kind: 'torr' | 'jac') => {
    setServerTest(kind === 'torr' ? 'Проверяем TorrServer…' : 'Проверяем JacRed…')
    try {
      if (kind === 'torr') await window.arev.testTorrServer(settingsForTorr)
      else await window.arev.testJacRedServer({ baseUrl: serverSettings.jacRedUrl, apiKey: serverSettings.jacRedApiKey })
      setServerTest(kind === 'torr' ? 'TorrServer доступен.' : 'JacRed доступен.')
    } catch (cause) { setServerTest(cause instanceof Error ? cause.message : 'Проверка не пройдена.') }
  }
  const findTorrents = async (manualQuery?: string) => {
    if (!selected) return
    if (!torrentSearchOpen) {
      const current = navigationStack.current[navigationStack.current.length - 1]
      if (current) current.scrollTop = scrollContainerRef.current?.scrollTop || 0
      navigationStack.current.push({ type: 'torrents', item: selected, scrollTop: 0 })
      setNavigationDepth(navigationStack.current.length - 1)
      window.history.pushState({ arevTorrents: selected.id }, '', '#/torrents')
      setTorrentSearchOpen(true)
    }
    const title = details?.title || details?.name || selected.title || selected.name || ''
    const original = details?.original_title || details?.original_name || ''
    const year = releaseYear(details || selected)
    const query = (manualQuery !== undefined ? manualQuery : [title, original, year].filter(Boolean).join(' ')).trim()
    setTorrentSearchText(query)
    setTorrentLoading(true)
    setTorrentError('')
    setTorrentResults([])
    try {
      const queries = manualQuery !== undefined ? [query] : [...new Set([query, [title, year].filter(Boolean).join(' '), original && year ? original + ' ' + year : original].filter(Boolean))]
      const settled = await Promise.allSettled(queries.map((entry) => window.arev.searchTorrents(entry, { baseUrl: serverSettings.jacRedUrl, apiKey: serverSettings.jacRedApiKey })))
      const successful = settled.filter((result): result is PromiseFulfilledResult<TorrentResult[]> => result.status === 'fulfilled').flatMap((result) => result.value)
      if (!successful.length && settled.length) {
        const failed = settled.find((result): result is PromiseRejectedResult => result.status === 'rejected')
        if (failed) throw failed.reason
      }
      const unique = new Map<string, TorrentResult>()
      successful.forEach((torrent) => unique.set(torrent.magnetUri || torrent.id, torrent))
      const sorted = [...unique.values()].sort((a, b) => b.seeders - a.seeders)
      setTorrentResults(sorted)
      if (!sorted.length) setTorrentError('По этому запросу раздачи не найдены.')
    } catch (cause) { setTorrentError(cause instanceof Error ? cause.message : 'Не удалось выполнить поиск JacRed.') }
    finally { setTorrentLoading(false) }
  }
  const startTorrentFile = async (hash: string, file: { id: number; path: string; length: number }, title?: string) => {
    try {
      await window.arev.playTorrentFile(hash, title || file.path, file.id, settingsForTorr)
      setPlayerActive(true)
      setPlayerHudVisible(true)
      localStorage.setItem('arev:episode:' + hash, String(file.id))
      const saved = Number(localStorage.getItem('arev:watch:' + hash + ':' + file.id) || 0)
      if (saved > 5) window.setTimeout(() => void window.arev.seekPlayer(saved), 2500)
      revealPlayerHud()
    } catch (cause) {
      setTorrentError(cause instanceof Error ? cause.message : 'Не удалось открыть видео в MPV.')
    }
  }
  const playSelectedTorrent = async (torrent: TorrentResult) => {
    if (!torrent.magnetUri) { setTorrentError('У раздачи отсутствует magnet-ссылка.'); return }
    setTorrentLoading(true)
    setTorrentError('')
    setActiveTorrent(torrent)
    autoNextEpisode.current = ''
    try {
      const result = await window.arev.addTorrent(torrent.magnetUri, settingsForTorr)
      const videoFiles = result.files.filter((file) => /\.(mkv|mp4|avi|mov|m4v|webm|ts|m2ts|mpg|mpeg)$/i.test(file.path))
      if (!videoFiles.length) throw new Error('В раздаче не найдено видеофайлов.')
      setTorrentHash(result.hash)
      localStorage.setItem('arev:last-torrent', JSON.stringify({ hash: result.hash, magnet: torrent.magnetUri, title: torrent.title }))
      setTorrentFiles(videoFiles)
      if (videoFiles.length === 1) await startTorrentFile(result.hash, videoFiles[0], torrent.title)
    } catch (cause) { setTorrentError(cause instanceof Error ? cause.message : 'Не удалось добавить раздачу в TorrServer.') }
    finally { setTorrentLoading(false) }
  }
  const revealPlayerHud = () => {
    setPlayerHudVisible(true)
    if (playerHideTimer.current !== null) window.clearTimeout(playerHideTimer.current)
    playerHideTimer.current = window.setTimeout(() => setPlayerHudVisible(false), 3200)
  }
  const backFromPlayer = async () => {
    await window.arev.stopPlayer()
    setPlayerActive(false)
    setTorrentFiles([])
    if (navigationStack.current.length > 1) window.history.back()
  }
  const visibleTorrentResults = torrentResults.filter((torrent) => {
    const resolution = torrentResolution(torrent) || ''
    const qualityOk = qualityFilter === 'all' || resolution === qualityFilter
    const voices = torrent.metadata.voices || []
    const voiceOk = voiceFilter === 'all' || voices.some((voice) => voice.toLowerCase().includes(voiceFilter.toLowerCase()))
    return qualityOk && voiceOk
  }).sort((a, b) => torrentSort === 'asc' ? a.seeders - b.seeders : b.seeders - a.seeders)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && settingsOpen) { event.preventDefault(); setSettingsOpen(false); return }
      if (playerActive && (event.key === 'Escape' || (event.altKey && event.key === 'ArrowLeft'))) { event.preventDefault(); void backFromPlayer(); return }
      if ((event.key === 'Escape' && navigationStack.current.length > 1) || (event.altKey && event.key === 'ArrowLeft' && navigationStack.current.length > 1)) { event.preventDefault(); goBack() }
    }
    const onMouseDown = (event: MouseEvent) => {
      if (event.button === 3 && navigationStack.current.length > 1) {
        event.preventDefault()
        if (playerActive) void backFromPlayer()
        else goBack()
      }
    }
    const scrollContainer = scrollContainerRef.current
    const previousOverflow = scrollContainer?.style.overflowY ?? ''
    if (selected && scrollContainer) scrollContainer.style.overflowY = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onMouseDown)
    return () => {
      if (selected && scrollContainer) scrollContainer.style.overflowY = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onMouseDown)
      if (detailsCloseTimer.current !== null) {
        window.clearTimeout(detailsCloseTimer.current)
        detailsCloseTimer.current = null
      }
    }
  }, [selected, torrentSearchOpen, playerActive, settingsOpen])

  useEffect(() => {
    if (!playerActive) return
    let mounted = true
    let busy = false
    const refresh = async () => {
      if (busy) return
      busy = true
      try {
        const snapshot = await window.arev.getPlayerStats()
        if (!mounted) return
        setPlayerStats(snapshot)
        const time = Number(snapshot.playback.time)
        const duration = Number(snapshot.playback.duration)
        if (!isSeeking) setPlayerSeek(Number.isFinite(time) ? time : 0)
        const volume = Number(snapshot.playback.volume)
        if (Number.isFinite(volume)) setPlayerVolume(volume)
        const episodeId = localStorage.getItem('arev:episode:' + torrentHash)
        if (episodeId && Number.isFinite(time) && time > 0) localStorage.setItem('arev:watch:' + torrentHash + ':' + episodeId, String(time))
        if (duration > 0 && time >= duration - 2 && torrentFiles.length > 1 && autoNextEpisode.current !== episodeId) {
          const currentIndex = torrentFiles.findIndex((file) => String(file.id) === episodeId)
          const next = torrentFiles[currentIndex + 1]
          if (next) { autoNextEpisode.current = String(episodeId); void startTorrentFile(torrentHash, next, activeTorrent?.title) }
        }
      } catch { /* stats are non-critical while the stream initializes */ }
      finally { busy = false }
    }
    void refresh()
    const interval = window.setInterval(() => void refresh(), 900)
    return () => { mounted = false; window.clearInterval(interval) }
  }, [playerActive, torrentHash, torrentFiles, isSeeking])

  return (
    <div className="arev-home">
      <header className={`topbar ${scrolled ? 'topbar--solid' : ''}`}>
        <div className="topbar__inner">
          <a className="brand" href="#" onClick={(event) => event.preventDefault()}>Arev</a>
          <nav className="main-nav" aria-label="Основная навигация">
            {([
              ['home', 'Главная'],
              ['movies', 'Фильмы'],
              ['tv', 'Сериалы'],
              ['list', 'Мой список']
            ] as const).map(([tab, title]) => (
              <button key={tab} className={`main-nav__item${activeTab === tab ? ' main-nav__item--active' : ''}`} aria-current={activeTab === tab ? 'page' : undefined} onClick={() => {
                const container = scrollContainerRef.current
                if (container) tabScrollPositions.current[activeTab] = container.scrollTop
                navigationStack.current = [{ type: 'root', scrollTop: 0 }]
                setNavigationDepth(0)
                window.history.replaceState({ arevRootTab: tab }, '', '#/')
                setActiveTab(tab)
                setActiveCategory(null)
                setSearch('')
                setSelected(null)
                setDetails(null)
                setSimilar([])
                setTorrentResults([])
                window.requestAnimationFrame(() => {
                  if (container) container.scrollTop = tabScrollPositions.current[tab]
                })
              }}>{title}</button>
            ))}
          </nav>
          <label className="search-box">
            <Search size={18} />
            <input value={search} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск" aria-label="Поиск фильмов" />
            {search && <button aria-label="Очистить поиск" onClick={() => setSearch('')}><X size={16} /></button>}
          </label>
          <button className="topbar__settings" aria-label="Настройки серверов" title="Настройки" onClick={() => setSettingsOpen(true)}><Settings size={18} /></button>
          <div className="window-controls" aria-label="Управление окном">
            <button onClick={() => window.arev.minimizeWindow()} aria-label="Свернуть"><Minus size={15} /></button>
            <button onClick={() => window.arev.toggleMaximizeWindow()} aria-label="Развернуть или восстановить"><Square size={12} /></button>
            <button className="window-controls__close" onClick={() => window.arev.closeWindow()} aria-label="Закрыть"><CloseIcon size={15} /></button>
          </div>
        </div>
      </header>

      <div className="app-scroll-container" ref={scrollContainerRef}>
      <main>
        {loading && !data ? (
          <>
            <div className="hero hero--loading"><div className="hero__loading-glow" /></div>
            <div className="home-content">
              {['В тренде', 'Популярные фильмы', 'Популярные сериалы'].map((title) => <SkeletonRow key={title} title={title} />)}
            </div>
          </>
        ) : error && !data ? (
          <div className="home-error">
            <h1>Не удалось загрузить главную</h1>
            <p>{error}</p>
            <button onClick={() => void loadHome(true)}>Повторить</button>
          </div>
        ) : (
          <>
            {!activeCategory && !selected && activeTab !== 'list' && (
              <section
                className={`hero${heroHovered || selected || searchFocused || search.trim() ? ' hero--paused' : ''}`}
                onMouseEnter={() => setHeroHovered(true)}
                onMouseLeave={() => setHeroHovered(false)}
              >
                {hero && (
                  <>
                    <div
                      className="hero__backdrop"
                      style={{ backgroundImage: `url("${backdropUrl(previousHeroIndex !== null ? heroSlides[previousHeroIndex]?.backdrop_path : hero.backdrop_path)}")` }}
                    />
                    {previousHeroIndex !== null && (
                      <div
                        key={activeHeroIndex}
                        className="hero__backdrop hero__backdrop--incoming"
                        style={{ backgroundImage: `url("${backdropUrl(hero.backdrop_path)}")` }}
                      />
                    )}
                  </>
                )}
                <div className="hero__content" key={hero?.id ?? 'hero-empty'}>
                  <h1>{hero ? mediaTitle(hero) : 'Откройте для себя кино'}</h1>
                  <p>{hero?.overview || 'Большая коллекция фильмов и сериалов. Найдите историю, которую захочется посмотреть.'}</p>
                  <div className="hero__actions">
                    {hero && <button className="hero-button hero-button--light" onClick={() => void openDetails(hero)}><Play size={19} fill="currentColor" /> Смотреть</button>}
                    {hero && <button className="hero-button hero-button--muted" onClick={() => void openDetails(hero)}><Info size={19} /> Подробнее</button>}
                  </div>
                </div>
                {heroSlides.length > 1 && (
                  <>
                    <div className="hero__indicators" aria-label="Слайды баннера">
                      {heroSlides.map((slide, index) => (
                        <button
                          key={slide.id}
                          className={`hero__indicator${index === activeHeroIndex ? ' hero__indicator--active' : ''}`}
                          aria-label={`Показать слайд ${index + 1}: ${mediaTitle(slide)}`}
                          aria-current={index === activeHeroIndex ? 'true' : undefined}
                          onClick={() => changeHero(index)}
                        >
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            <div className={`home-content${activeCategory ? ' home-content--category' : ''}`}>
              {error && <div className="inline-error">{error} <button onClick={() => void loadHome(true)}>Обновить</button></div>}
              {activeTab === 'list' ? (
                <section className="my-list-page">
                  <div className="my-list-page__heading">
                    <h1>Мой список <span>{savedItems.length + legacySavedKeys.length}</span></h1>
                    <div className="my-list-page__filters" role="group" aria-label="Фильтр моего списка">
                      {(['all', 'movie', 'tv'] as const).map((filter) => (
                        <button key={filter} className={myListFilter === filter ? 'is-active' : ''} aria-pressed={myListFilter === filter} onClick={() => setMyListFilter(filter)}>
                          {filter === 'all' ? 'Все' : filter === 'movie' ? 'Фильмы' : 'Сериалы'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {filteredSavedItems.length ? (
                    <div className="my-list-grid">
                      {filteredSavedItems.map((item) => (
                        <MovieCard key={savedKey(item)} item={item} onSelect={(entry) => void openDetails(entry)} origin="center" onActivate={() => undefined} isSaved onToggleSaved={toggleSavedItem} />
                      ))}
                    </div>
                  ) : savedItems.length + legacySavedKeys.length ? (
                    <div className="my-list-page__empty"><p>В этой категории пока ничего нет.</p></div>
                  ) : (
                    <div className="my-list-page__empty">
                      <BookmarkPlus size={36} />
                      <h2>Здесь пока пусто</h2>
                      <p>Добавляйте фильмы и сериалы, чтобы быстро находить их позже.</p>
                      <button onClick={() => { setActiveTab('home'); setMyListFilter('all'); if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0 }}>На главную</button>
                    </div>
                  )}
                </section>
              ) : activeCategory ? (
                <section className="category-page">
                  <div className="category-page__heading">
                    {navigationDepth > 0 && <button className="category-page__back" onClick={goBack}><ChevronLeft size={18} /> Назад</button>}
                    <h1>{activeCategory.title}</h1>
                    <span>{categoryItems.length ? `${categoryItems.length} материалов` : ''}</span>
                  </div>
                  {categoryError && <div className="inline-error">{categoryError} <button onClick={() => void loadCategoryPage(activeCategory.id, categoryPage + 1, categoryItems.length > 0)}>Повторить</button></div>}
                  <div className="category-grid">
                    {categoryItems.map((item) => (
                      <MovieCard key={`${item.media_type || (item.name ? 'tv' : 'movie')}:${item.id}`} item={item} onSelect={(entry) => void openDetails(entry)} origin="center" onActivate={() => undefined} />
                    ))}
                  </div>
                  <div ref={categoryLoadSentinelRef} className="category-page__load-sentinel" aria-hidden="true" />
                  {categoryLoading && <div className="category-page__loading"><LoaderCircle className="spin" size={18} /> Загружаем материалы</div>}
                  {categoryError && categoryItems.length > 0 && <button className="category-page__load-more" onClick={loadMoreCategory}>Повторить загрузку</button>}
                  {!categoryLoading && !categoryHasMore && categoryItems.length > 0 && <p className="category-page__end">Больше материалов нет</p>}
                  {!categoryLoading && !categoryError && !categoryItems.length && <p className="category-page__end">В этой категории пока нет материалов</p>}
                </section>
              ) : browseLoading && activeTab !== 'home' && !catalogData ? (
                <div className="home-content home-content--loading">{['Популярное', 'Подборка', 'Ещё интересное'].map((title) => <SkeletonRow key={title} title={title} />)}</div>
              ) : browseError && !catalogData ? (
                <div className="home-error"><h2>Не удалось загрузить каталог</h2><p>{browseError}</p><button onClick={() => setBrowseMediaType(null)}>Повторить</button></div>
              ) : visibleShelves.length ? visibleShelves.map((shelf) => <MovieRow key={shelf.title} shelf={shelf} onSelect={(item) => void openDetails(item)} onViewAll={openCategory} savedKeys={savedKeys} onToggleSaved={toggleSavedItem} />) : (
                <div className="empty-search">Ничего не найдено по запросу «{search}»</div>
              )}
            </div>
          </>
        )}
      </main>
      </div>

      {selected && (
        <div className="details-page details-page--enter" key={selected.id + ':' + mediaType}>
          <section className="details-page__content" aria-label={mediaTitle(selected)}>
            <div className="details-page__hero">
              {mediaDetails.backdrop_path && <img className={`details-page__backdrop${detailsBackdropLoaded ? ' is-loaded' : ''}`} src={backdropUrl(mediaDetails.backdrop_path)} alt="" onLoad={() => setDetailsBackdropLoaded(true)} />}
              <div className="details-page__backdrop-shade" />
              {navigationDepth > 0 && <button className="details-page__back" onClick={goBack}><ArrowLeft size={17} /> Назад</button>}
              <div className="details-page__hero-content">
                <span className="details-page__kind">{mediaType === 'movie' ? 'ФИЛЬМ' : 'СЕРИАЛ'}</span>
                <h1>{mediaTitle(mediaDetails)}</h1>
                {(mediaDetails.original_title || mediaDetails.original_name) && (mediaDetails.original_title || mediaDetails.original_name) !== mediaTitle(mediaDetails) && <p className="details-page__original-title">{mediaDetails.original_title || mediaDetails.original_name}</p>}
                <div className="details-page__meta">
                  {mediaDetails.vote_average ? <span className="details-page__rating">★ {mediaDetails.vote_average.toFixed(1)}</span> : null}
                  {releaseYear(mediaDetails) && <span>{releaseYear(mediaDetails)}</span>}
                  {mediaType === 'movie' && details?.runtime ? <span>{details.runtime} мин.</span> : null}
                  {mediaType === 'tv' && details?.number_of_seasons ? <span>{details.number_of_seasons} сез. · {details.number_of_episodes || 0} сер.</span> : null}
                  {ageRating && <span className="details-page__age">{ageRating}</span>}
                </div>
                {details?.tagline && <p className="details-page__tagline">{details.tagline}</p>}
                <div className="details-page__actions">
                  <button className="details-action details-action--primary" onClick={() => void findTorrents()} disabled={torrentLoading}>{torrentLoading ? <LoaderCircle className="spin" size={17} /> : <Play size={17} fill="currentColor" />} Смотреть</button>
                  {trailer && <a className="details-action details-action--glass" href={'https://www.youtube.com/watch?v=' + trailer.key} target="_blank" rel="noreferrer"><Play size={16} /> Трейлер</a>}
                  <button className="details-action details-action--glass" onClick={toggleSaved}>{isSaved ? <BookmarkCheck size={17} /> : <BookmarkPlus size={17} />}{isSaved ? 'В моём списке' : '+ В мой список'}</button>
                </div>
                {detailsLoading && <div className="details-skeleton" aria-label="Загрузка информации"><span /><span /><span /></div>}
                {detailsError && <p className="details-error">{detailsError}</p>}

              </div>
            </div>
            <div className="details-page__body">
              <div className="details-page__columns">
                <main className="details-page__main">
                  {mediaDetails.overview && <section className="details-section"><h2>О фильме</h2><p className="details-page__overview">{mediaDetails.overview}</p></section>}
                  {mediaType === 'tv' && seasons.length > 0 ? (
                    <section className="details-section details-episodes">
                      <div className="details-section__heading"><h2>Серии</h2><select value={selectedSeason ?? seasons.find((season) => season.season_number > 0)?.season_number ?? seasons[0].season_number} onChange={(event) => void loadSeason(Number(event.target.value))}>{seasons.filter((season) => season.season_number >= 0).map((season) => <option key={season.id} value={season.season_number}>{season.name || 'Сезон ' + season.season_number}</option>)}</select></div>
                      {seasonLoading && <div className="details-skeleton details-skeleton--episodes"><span /><span /></div>}
                      {seasonError && <p className="details-error">{seasonError}</p>}
                      {seasonDetails?.episodes?.map((episode: TmdbEpisode) => <article className="details-episode" key={episode.id}>{episode.still_path && <img src={stillUrl(episode.still_path)} alt="" loading="lazy" />}<div className="details-episode__info"><div className="details-episode__heading"><strong>{episode.episode_number}. {episode.name}</strong>{episode.runtime ? <span>{episode.runtime} мин.</span> : null}</div>{episode.overview && <p>{episode.overview}</p>}</div></article>)}
                    </section>
                  ) : null}
                </main>
                {(director?.name || mainCast.length || details?.genres?.length || details?.production_countries?.length) ? <aside className="details-page__sidebar"><section className="details-section"><h2>Информация</h2><dl className="details-facts">{director?.name && <div><dt>Режиссёр</dt><dd>{director.name}</dd></div>}{mainCast.length > 0 && <div><dt>В ролях</dt><dd>{mainCast.slice(0, 6).map((person) => person.name).join(', ')}</dd></div>}{details?.genres?.length ? <div><dt>Жанры</dt><dd>{details.genres.map((genre) => genre.name).join(', ')}</dd></div> : null}{details?.production_countries?.length ? <div><dt>Страна</dt><dd>{details.production_countries.map((country) => country.name).join(', ')}</dd></div> : null}</dl></section></aside> : null}
              </div>
              {mainCast.length > 0 && <section className="details-section details-cast"><h2>Актёры</h2><div className="details-cast__rail">{mainCast.map((person) => <article className="details-cast-card" key={person.id}>{person.profile_path && <img src={profileUrl(person.profile_path)} alt="" loading="lazy" />}<strong>{person.name}</strong><span>{person.character || 'В ролях'}</span></article>)}</div></section>}
              {(similarLoading || similarError || similar.length > 0) && <section className="details-section details-recommendations"><h2>Рекомендации</h2>{similarLoading ? <div className="details-skeleton details-skeleton--cards"><span /><span /><span /><span /></div> : similarError ? <p className="details-error">{similarError}</p> : <div className="details-recommendations__rail">{similar.map((item) => <button className="details-recommendation-card" key={(item.media_type || mediaType) + ':' + item.id} onClick={() => void openDetails(item)}>{item.poster_path && <img src={cardUrl(item.poster_path)} alt="" loading="lazy" />}<strong>{mediaTitle(item)}</strong><span>{releaseYear(item)}{item.vote_average ? ' · ★ ' + item.vote_average.toFixed(1) : ''}</span></button>)}</div>}</section>}
            </div>
          </section>
        </div>
      )}
      {settingsOpen && <div className="arev-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false) }}>
        <section className="arev-settings glass-panel" role="dialog" aria-modal="true" aria-label="Настройки серверов">
          <header><h2>Подключения</h2><button onClick={() => setSettingsOpen(false)} aria-label="Закрыть"><X size={19} /></button></header>
          <div className="arev-settings__group"><h3>TorrServer</h3>
            <label>Адрес сервера<input value={serverSettings.torrServerUrl} onChange={(e) => setServerSettings((s) => ({ ...s, torrServerUrl: e.target.value }))} placeholder="http://127.0.0.1:8090" /></label>
            <div className="arev-settings__row"><label>Логин<input value={serverSettings.torrServerUsername} onChange={(e) => setServerSettings((s) => ({ ...s, torrServerUsername: e.target.value }))} /></label><label>Пароль<input type="password" value={serverSettings.torrServerPassword} onChange={(e) => setServerSettings((s) => ({ ...s, torrServerPassword: e.target.value }))} /></label></div>
            <button className="arev-glass-button" onClick={() => void testServers('torr')}>Проверить соединение</button>
          </div>
          <div className="arev-settings__group"><h3>JacRed</h3>
            <label>Адрес сервера<input value={serverSettings.jacRedUrl} onChange={(e) => setServerSettings((s) => ({ ...s, jacRedUrl: e.target.value }))} placeholder="http://127.0.0.1:9117" /></label>
            <label>API Key<input value={serverSettings.jacRedApiKey} onChange={(e) => setServerSettings((s) => ({ ...s, jacRedApiKey: e.target.value }))} placeholder="Необязательно" /></label>
            <button className="arev-glass-button" onClick={() => void testServers('jac')}>Проверить доступность</button>
          </div>
          {serverTest && <p className="arev-settings__status">{serverTest}</p>}
          <footer><button className="arev-primary-button" onClick={() => { persistServers(); setSettingsOpen(false) }}>Сохранить</button></footer>
        </section>
      </div>}
      {torrentSearchOpen && selected && <section className="torrent-search-page">
        <header className="torrent-search-page__header"><button onClick={goBack}><ArrowLeft size={17} /> Назад</button><div><h1>Раздачи</h1><p>{mediaTitle(details || selected)}</p></div></header>
        <form className="torrent-search-page__search" onSubmit={(e) => { e.preventDefault(); void findTorrents(torrentSearchText) }}><input value={torrentSearchText} onChange={(e) => setTorrentSearchText(e.target.value)} placeholder="Название, оригинальное название, год" /><button type="submit" disabled={torrentLoading}><Search size={17} /> Найти</button></form>
        <div className="torrent-filters glass-panel"><label>Качество<select value={qualityFilter} onChange={(e) => setQualityFilter(e.target.value)}><option value="all">Любое</option><option value="2160p">2160p</option><option value="1080p">1080p</option><option value="720p">720p</option></select></label><label>Озвучка<select value={voiceFilter} onChange={(e) => setVoiceFilter(e.target.value)}><option value="all">Любая</option>{[...new Set(torrentResults.flatMap((t) => t.metadata.voices || []))].map((voice) => <option key={voice} value={voice}>{voice}</option>)}</select></label><label>Сиды<select value={torrentSort} onChange={(e) => setTorrentSort(e.target.value as 'desc' | 'asc')}><option value="desc">Сначала больше</option><option value="asc">Сначала меньше</option></select></label></div>
        {torrentLoading && <div className="torrent-search-page__loading"><LoaderCircle className="spin" /> Ищем раздачи…</div>}
        {torrentError && <p className="torrent-search-page__error">{torrentError}</p>}
        <div className="torrent-results">{visibleTorrentResults.map((torrent) => <button className="torrent-result glass-panel" key={torrent.id} onClick={() => void playSelectedTorrent(torrent)} disabled={torrentLoading || !torrent.magnetUri}>
          <div className="torrent-result__title"><strong>{torrent.title}</strong><div className="torrent-result__badges">{torrentResolution(torrent) && <span>{torrentResolution(torrent)}</span>}{torrent.metadata.hdr && <span>HDR</span>}{torrent.metadata.dolbyVision && <span>DV</span>}{torrent.metadata.hevc && <span>HEVC</span>}</div></div>
          <div className="torrent-result__meta"><span>{torrent.metadata.voices?.join(', ') || 'Озвучка не указана'}</span><span>{torrent.size ? (torrent.size / 1024 ** 3).toFixed(2) + ' ГБ' : 'Размер неизвестен'}</span><span>{torrent.seeders} сидов</span><span>{torrent.tracker || torrent.category || 'Трекер не указан'}</span></div>
        </button>)}</div>
        {torrentFiles.length > 1 && <div className="torrent-episodes glass-panel"><h3>Выберите серию / файл</h3>{torrentFiles.map((file) => <button key={file.id} onClick={() => void startTorrentFile(torrentHash, file, activeTorrent?.title)}><Play size={15} />{file.path}<span>{file.length ? (file.length / 1024 ** 3).toFixed(2) + ' ГБ' : ''}</span></button>)}</div>}
      </section>}
      {playerActive && <section className="arev-player" onMouseMove={revealPlayerHud} onMouseEnter={revealPlayerHud}>
        <canvas id="mpv-canvas" className="arev-player__canvas" />
        {(playerStats?.cache?.paused === true || !playerStats?.video?.codec) && <div className="arev-player__buffer"><LoaderCircle className="spin" /><strong>Буферизация TorrServer</strong><span>{(Number(playerStats?.cache?.speed) / 1024 / 1024 || 0).toFixed(2)} МБ/с</span><span>Пиры: {playerStats?.torrServer?.peers ?? 'н/д'}</span><progress max="100" value={Number(playerStats?.cache?.buffering) || 0} /></div>}
        <div className={'arev-player__hud' + (playerHudVisible ? ' is-visible' : '')}>
          <header><button onClick={() => void backFromPlayer()}><ArrowLeft size={18} /> Назад</button><strong>{(activeTorrent?.title || (selected ? mediaTitle(selected) : '')) + (torrentFiles.find((file) => String(file.id) === localStorage.getItem('arev:episode:' + torrentHash)) ? ' · ' + torrentFiles.find((file) => String(file.id) === localStorage.getItem('arev:episode:' + torrentHash))?.path : '')}</strong></header>
          <footer>
            <div className="arev-player__timeline"><span>{formatTime(Number(playerStats?.playback.time) || 0)}</span><input type="range" min="0" max={Number(playerStats?.playback.duration) || 1} value={Math.min(playerSeek, Number(playerStats?.playback.duration) || 1)} onPointerDown={() => setIsSeeking(true)} onChange={(e) => setPlayerSeek(Number(e.target.value))} onPointerUp={() => { setIsSeeking(false); void window.arev.seekPlayer(playerSeek) }} /><span>{formatTime(Number(playerStats?.playback.duration) || 0)}</span></div>
            <div className="arev-player__controls">
              <button onClick={() => void window.arev.togglePlayerPause()} aria-label="Пауза или воспроизведение">{playerStats?.playback.paused === true ? <Play fill="currentColor" /> : <Pause />}</button>
              <button onClick={() => void window.arev.seekPlayer(Math.max(0, (Number(playerStats?.playback.time) || 0) - 10))}>−10</button>
              <button onClick={() => void window.arev.seekPlayer((Number(playerStats?.playback.time) || 0) + 10)}>+10</button>
              <label><Volume2 size={17} /><input type="range" min="0" max="100" value={playerVolume} onChange={(e) => { const value = Number(e.target.value); setPlayerVolume(value); void window.arev.setPlayerVolume(value) }} /></label>
              <label>Аудио<select onChange={(e) => void window.arev.setPlayerTrack('aid', Number(e.target.value))}>{getTrackOptions(playerStats?.playback.tracks, 'audio')}</select></label>
              <label>Субтитры<select onChange={(e) => void window.arev.setPlayerTrack('sid', e.target.value === 'no' ? 'no' : Number(e.target.value))}><option value="no">Выкл.</option>{getTrackOptions(playerStats?.playback.tracks, 'sub')}</select></label>
              {torrentFiles.length > 1 && <button onClick={() => { const current = torrentFiles.findIndex((file) => file.id === Number(localStorage.getItem('arev:episode:' + torrentHash))); const next = torrentFiles[Math.min(torrentFiles.length - 1, Math.max(0, current + 1))]; if (next) void startTorrentFile(torrentHash, next, activeTorrent?.title) }}><SkipForward size={17} /> Следующая серия</button>}
              <button onClick={() => void window.arev.togglePlayerFullscreen()} aria-label="Полный экран"><Maximize size={17} /></button>
            </div>
          </footer>
        </div>
      </section>}


    </div>
  )
}
