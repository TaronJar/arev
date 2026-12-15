import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, WheelEvent } from 'react'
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
  X as CloseIcon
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
  onActivate: (event: MouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>) => void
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
            onLoad={() => setImageLoaded(true)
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

  const getHoverOrigin = (event: MouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>): HoverOrigin => {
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
  type NavigationEntry = { type: 'root' } | { type: 'details'; item: TmdbMedia; scrollTop: number } | { type: 'category'; category: { id: TmdbCategoryId; title: string }; scrollTop: number }
  const navigationStack = useRef<NavigationEntry[]>([{ type: 'root' }])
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
    const shownInEarlierShelves = new Set<string>()

    return shelves
      .map((shelf) => {
        const items = shelf.items.filter((item) => {
          const mediaType = item.media_type || (item.name ? 'tv' : 'movie')
          const itemKey = `${mediaType}:${item.id}`
          const isHeroDuplicate = (shelf.id === 'trending' || (activeTab !== 'home' && shelf === shelves[0])) && heroSlideKeys.has(itemKey)
          const matchesType = activeTab === 'movies' ? mediaType === 'movie' : activeTab === 'tv' ? mediaType === 'tv' : true
          const matchesSearch = !query || mediaTitle(item).toLocaleLowerCase('ru').includes(query)
          return matchesType && !isHeroDuplicate && matchesSearch && !shownInEarlierShelves.has(itemKey)
        })

        items.forEach((item) => {
          const mediaType = item.media_type || (item.name ? 'tv' : 'movie')
          shownInEarlierShelves.add(`${mediaType}:${item.id}`)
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
      const previous = navigationStack.current[navigationStack.current.length - 1] || { type: 'root' as const }
      setNavigationDepth(navigationStack.current.length - 1)
      detailsRequestId.current += 1
      categoryRequestId.current += 1
      setDetailsClosing(false)
      setTorrentResults([])
      setTorrentError('')
      if (previous.type === 'details') {
        setActiveCategory(null)
        void openDetails(previous.item, true)
      } else if (previous.type === 'category') {
        setSelected(null)
        setDetails(null)
        setSimilar([])
        setActiveCategory(previous.category)
        window.requestAnimationFrame(() => { if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = previous.scrollTop })
      } else {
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
    if (!activeCategory || selected) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && window.location.hash.startsWith('#/category/')) {
        window.history.back()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeCategory, selected])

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

  const findTorrents = async () => {
    if (!selected) return
    setTorrentLoading(true)
    setTorrentError('')
    setTorrentResults([])
    try {
      const results = await window.arev.searchTorrents(mediaTitle(details || selected))
      setTorrentResults(results)
      if (!results.length) setTorrentError('Раздачи по этому названию не найдены в JacRed.')
    } catch (cause) {
      setTorrentError(cause instanceof Error ? cause.message : 'Не удалось выполнить поиск в JacRed.')
    } finally {
      setTorrentLoading(false)
    }
  }

  const playSelectedTorrent = async (torrent: TorrentResult) => {
    if (!torrent.magnetUri) {
      setTorrentError('У этой раздачи нет magnet-ссылки.')
      return
    }
    setTorrentLoading(true)
    setTorrentError('')
    try {
      await window.arev.playTorrent(torrent.magnetUri, torrent.title)
      closeDetails()
    } catch (cause) {
      setTorrentError(cause instanceof Error ? cause.message : 'Не удалось запустить воспроизведение.')
    } finally {
      setTorrentLoading(false)
    }
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key === 'Escape' && navigationStack.current.length > 1) || (event.altKey && event.key === 'ArrowLeft' && navigationStack.current.length > 1)) {
        event.preventDefault()
        goBack()
      }
    }
    const onMouseDown = (event: MouseEvent) => {
      if (event.button === 3 && navigationStack.current.length > 1) {
        event.preventDefault()
        goBack()
      }
    }
    const scrollContainer = scrollContainerRef.current
    const previousOverflow = scrollContainer?.style.overflowY ?? ''
    if (scrollContainer) scrollContainer.style.overflowY = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onMouseDown)
    return () => {
      if (scrollContainer) scrollContainer.style.overflowY = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onMouseDown)
      if (detailsCloseTimer.current !== null) {
        window.clearTimeout(detailsCloseTimer.current)
        detailsCloseTimer.current = null
      }
    }
  }, [selected])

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
                navigationStack.current = [{ type: 'root' }]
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
                {torrentError && <p className="details-error">{torrentError}</p>}
                {torrentResults.length > 0 && <div className="details-torrents"><h3>Выберите раздачу</h3>{torrentResults.map((torrent) => <button className="details-torrent" key={torrent.id} onClick={() => void playSelectedTorrent(torrent)} disabled={torrentLoading || !torrent.magnetUri}><span className="details-torrent__main"><strong>{torrent.title}</strong><small>{torrent.tracker || torrent.category || 'Источник'} · {torrent.size ? (torrent.size / 1024 ** 3).toFixed(2) + ' ГБ' : 'Размер неизвестен'}</small></span><span className="details-torrent__seeders">{torrent.seeders} сидов</span></button>)}</div>}
              </div>
            </div>
            <div className="details-page__body">
              <div className="details-page__columns">
                <main className="details-page__main">
                  <section className="details-section"><h2>О фильме</h2><p className="details-page__overview">{mediaDetails.overview || 'Описание пока недоступно.'}</p></section>
                  {mediaType === 'tv' && seasons.length > 0 ? (
                    <section className="details-section details-episodes">
                      <div className="details-section__heading"><h2>Серии</h2><select value={selectedSeason ?? seasons.find((season) => season.season_number > 0)?.season_number ?? seasons[0].season_number} onChange={(event) => void loadSeason(Number(event.target.value))}>{seasons.filter((season) => season.season_number >= 0).map((season) => <option key={season.id} value={season.season_number}>{season.name || 'Сезон ' + season.season_number}</option>)}</select></div>
                      {seasonLoading && <div className="details-skeleton details-skeleton--episodes"><span /><span /></div>}
                      {seasonError && <p className="details-error">{seasonError}</p>}
                      {seasonDetails?.episodes?.map((episode: TmdbEpisode) => <article className="details-episode" key={episode.id}>{episode.still_path ? <img src={stillUrl(episode.still_path)} alt="" loading="lazy" /> : <div className="details-episode__placeholder" />}<div className="details-episode__info"><div className="details-episode__heading"><strong>{episode.episode_number}. {episode.name}</strong>{episode.runtime ? <span>{episode.runtime} мин.</span> : null}</div><p>{episode.overview || 'Описание серии пока недоступно.'}</p></div></article>)}
                    </section>
                  ) : null}
                </main>
                <aside className="details-page__sidebar"><section className="details-section"><h2>Информация</h2><dl className="details-facts"><div><dt>Режиссёр</dt><dd>{director?.name || 'Не указан'}</dd></div><div><dt>В ролях</dt><dd>{mainCast.length ? mainCast.slice(0, 6).map((person) => person.name).join(', ') : 'Нет данных'}</dd></div><div><dt>Жанры</dt><dd>{details?.genres?.map((genre) => genre.name).join(', ') || 'Не указаны'}</dd></div><div><dt>Страна</dt><dd>{details?.production_countries?.map((country) => country.name).join(', ') || 'Не указана'}</dd></div></dl></section></aside>
              </div>
              {mainCast.length > 0 && <section className="details-section details-cast"><h2>Актёры</h2><div className="details-cast__rail">{mainCast.map((person) => <article className="details-cast-card" key={person.id}>{person.profile_path ? <img src={profileUrl(person.profile_path)} alt="" loading="lazy" /> : <div className="details-cast-card__placeholder" />}<strong>{person.name}</strong><span>{person.character || 'В ролях'}</span></article>)}</div></section>}
              <section className="details-section details-recommendations"><h2>Рекомендации</h2>{similarLoading ? <div className="details-skeleton details-skeleton--cards"><span /><span /><span /><span /></div> : similarError ? <p className="details-error">{similarError}</p> : similar.length ? <div className="details-recommendations__rail">{similar.map((item) => <button className="details-recommendation-card" key={(item.media_type || mediaType) + ':' + item.id} onClick={() => void openDetails(item)}>{item.poster_path ? <img src={cardUrl(item.poster_path)} alt="" loading="lazy" /> : <span className="details-recommendation-card__placeholder">{mediaTitle(item)}</span>}<strong>{mediaTitle(item)}</strong><span>{releaseYear(item)}{item.vote_average ? ' · ★ ' + item.vote_average.toFixed(1) : ''}</span></button>)}</div> : <p className="details-page__empty">Рекомендаций пока нет.</p>}</section>
            </div>
          </section>
        </div>
      )}

    </div>
  )
}
