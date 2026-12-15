import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, WheelEvent } from 'react'
import {
  ChevronLeft,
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
import type { TmdbCategoryId, TmdbDetails, TmdbHomeData, TmdbMedia } from '../../../../shared/tmdb'
import type { TorrentResult } from '../../../../shared/jacred'
import './home.css'

const IMAGE_BASE = 'https://image.tmdb.org/t/p/'
const backdropUrl = (path?: string | null) => path ? IMAGE_BASE + 'original' + path : ''
const cardUrl = (path?: string | null) => path ? IMAGE_BASE + 'w500' + path : ''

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

function MovieCard({ item, onSelect, origin, onActivate }: {
  item: TmdbMedia
  onSelect: (item: TmdbMedia) => void
  origin: HoverOrigin
  onActivate: (event: MouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>) => void
}) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const imagePath = item.poster_path

  return (
    <button
      className={`movie-card movie-card--origin-${origin}`}
      onClick={() => onSelect(item)}
      onPointerEnter={onActivate}
      onFocus={onActivate}
    >
      <div className="movie-card__visual">
        {!imageLoaded && !imageFailed && <span className="movie-card__image-skeleton" />}
        {imagePath && !imageFailed ? (
          <img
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
  )
}

function MovieRow({ shelf, onSelect, onViewAll }: { shelf: Shelf; onSelect: (item: TmdbMedia) => void; onViewAll: (shelf: Shelf) => void }) {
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
        <h2>{shelf.title}</h2>
        <div className="movie-row__heading-actions">
          <button className="movie-row__view-all" onClick={() => onViewAll(shelf)}>Смотреть всё</button>
          <div className="movie-row__arrows">
          <button aria-label="Прокрутить влево" onClick={() => move(-1)}><ChevronLeft /></button>
          <button aria-label="Прокрутить вправо" onClick={() => move(1)}><ChevronRight /></button>
          </div>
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
  const [details, setDetails] = useState<TmdbDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [similar, setSimilar] = useState<TmdbMedia[]>([])
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similarError, setSimilarError] = useState('')
  const [savedItems, setSavedItems] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem('arev:my-list') || '[]')
      return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
    } catch {
      return []
    }
  })
  const [detailsClosing, setDetailsClosing] = useState(false)
  const [torrentResults, setTorrentResults] = useState<TorrentResult[]>([])
  const [torrentLoading, setTorrentLoading] = useState(false)
  const [torrentError, setTorrentError] = useState('')
  const detailsRequestId = useRef(0)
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

  const shelves = useMemo<Shelf[]>(() => {
    if (!data) return []
    return data.rows.map((row) => ({ id: row.id, title: row.title, items: row.items }))
  }, [data])

  const heroSlides = useMemo(() => {
    const trending = data?.rows.find((row) => row.id === 'trending')?.items || []
    return trending
      .filter((item) => item.media_type === 'movie' && Boolean(item.backdrop_path))
      .slice(0, 5)
  }, [data])
  const activeHeroIndex = heroSlides.length ? heroIndex % heroSlides.length : 0
  const hero = heroSlides[activeHeroIndex]
  const heroSlideKeys = useMemo(() => new Set(
    heroSlides.map((item) => `movie:${item.id}`)
  ), [heroSlides])

  useEffect(() => {
    setHeroIndex(0)
    setPreviousHeroIndex(null)
  }, [data])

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
          const isHeroDuplicate = shelf.id === 'trending' && heroSlideKeys.has(itemKey)
          const matchesSearch = !query || mediaTitle(item).toLocaleLowerCase('ru').includes(query)
          return !isHeroDuplicate && matchesSearch && !shownInEarlierShelves.has(itemKey)
        })

        items.forEach((item) => {
          const mediaType = item.media_type || (item.name ? 'tv' : 'movie')
          shownInEarlierShelves.add(`${mediaType}:${item.id}`)
        })

        return { ...shelf, items }
      })
      .filter((shelf) => shelf.items.length > 0)
  }, [shelves, search, heroSlideKeys])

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
    if (!fromHistory) window.history.pushState({ arevDetails: item }, '', `#/details/${mediaType}/${item.id}`)
    const requestId = ++detailsRequestId.current
    if (detailsCloseTimer.current !== null) window.clearTimeout(detailsCloseTimer.current)
    setDetailsClosing(false)
    setSelected(item)
    setDetails(null)
    setDetailsError('')
    setDetailsLoading(true)
    setSimilar([])
    setSimilarError('')
    setSimilarLoading(true)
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

    if (similarResult.status === 'fulfilled') {
      setSimilar(similarResult.value.filter((entry) => entry.id !== item.id).slice(0, 12))
    } else {
      setSimilarError(similarResult.reason instanceof Error ? similarResult.reason.message : 'Не удалось загрузить похожие материалы.')
    }
    setSimilarLoading(false)
  }

  const closeDetails = () => {
    if (!selected) return
    if (window.location.hash.startsWith('#/details/')) {
      window.history.back()
      return
    }
    detailsRequestId.current += 1
    setSelected(null)
    setDetails(null)
    setSimilar([])
    setTorrentResults([])
    setDetailsClosing(false)
  }

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as { arevDetails?: TmdbMedia; arevCategory?: { id: TmdbCategoryId; title: string } } | null
      const item = state?.arevDetails
      if (item) {
        void openDetails(item, true)
        return
      }
      if (state?.arevCategory) {
        detailsRequestId.current += 1
        setSelected(null)
        setDetails(null)
        setSimilar([])
        setTorrentResults([])
        setDetailsClosing(false)
        openCategory(state.arevCategory, true)
        return
      }
      categoryRequestId.current += 1
      setActiveCategory(null)
      setCategoryItems([])
      detailsRequestId.current += 1
      setSelected(null)
      setDetails(null)
      setSimilar([])
      setTorrentResults([])
      setDetailsClosing(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  })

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
    try {
      localStorage.setItem('arev:my-list', JSON.stringify(savedItems))
    } catch {
      // Storage can be unavailable in restricted environments.
    }
  }, [savedItems])

  const selectedKey = selected ? `${selected.media_type === 'tv' || selected.name ? 'tv' : 'movie'}:${selected.id}` : ''
  const isSaved = Boolean(selectedKey && savedItems.includes(selectedKey))
  const toggleSaved = () => {
    if (!selectedKey) return
    setSavedItems((current) => current.includes(selectedKey)
      ? current.filter((key) => key !== selectedKey)
      : [...current, selectedKey])
  }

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
    if (!selected) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDetails()
    }
    const scrollContainer = scrollContainerRef.current
    const previousOverflow = scrollContainer?.style.overflowY ?? ''
    if (scrollContainer) scrollContainer.style.overflowY = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      if (scrollContainer) scrollContainer.style.overflowY = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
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
            <button className="main-nav__item main-nav__item--active">Главная</button>
            <button className="main-nav__item" onClick={() => setSearch('')}>Фильмы</button>
            <button className="main-nav__item" onClick={() => setSearch('')}>Сериалы</button>
            <button className="main-nav__item" onClick={() => setSearch('')}>Мой список</button>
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
                <span className="hero__eyebrow">ВЫБОР AREV</span>
                <h1>{hero ? mediaTitle(hero) : 'Откройте для себя кино'}</h1>
                <p>{hero?.overview || 'Большая коллекция фильмов и сериалов. Найдите историю, которую захочется посмотреть.'}</p>
                <div className="hero__actions">
                  {hero && <button className="hero-button hero-button--light" onClick={() => void openDetails(hero)}><Play size={19} fill="currentColor" /> Смотреть</button>}
                  {hero && <button className="hero-button hero-button--muted" onClick={() => void openDetails(hero)}><Info size={19} /> Подробнее</button>}
                </div>
              </div>
              {heroSlides.length > 1 && (
                <>
                  <button className="hero__arrow hero__arrow--left" aria-label="Предыдущий слайд" onClick={() => changeHero((activeHeroIndex - 1 + heroSlides.length) % heroSlides.length)}>
                    <ChevronLeft size={23} />
                  </button>
                  <button className="hero__arrow hero__arrow--right" aria-label="Следующий слайд" onClick={() => changeHero((activeHeroIndex + 1) % heroSlides.length)}>
                    <ChevronRight size={23} />
                  </button>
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

            <div className={`home-content${activeCategory ? ' home-content--category' : ''}`}>
              {error && <div className="inline-error">{error} <button onClick={() => void loadHome(true)}>Обновить</button></div>}
              {activeCategory ? (
                <section className="category-page">
                  <div className="category-page__heading">
                    <button className="category-page__back" onClick={() => window.history.back()}><ChevronLeft size={18} /> Назад</button>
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
              ) : visibleShelves.length ? visibleShelves.map((shelf) => <MovieRow key={shelf.id} shelf={shelf} onSelect={(item) => void openDetails(item)} onViewAll={openCategory} />) : (
                <div className="empty-search">Ничего не найдено по запросу «{search}»</div>
              )}
            </div>
          </>
        )}
      </main>
      </div>

      {selected && (
        <div
          className={`details-page${detailsClosing ? ' details-page--closing' : ''}`}
        >
          <section className={`details-page__content${detailsClosing ? ' details-page__content--closing' : ''}`} aria-label={mediaTitle(selected)}>
            <button className="details-page__content__close" onClick={closeDetails} aria-label="Закрыть"><X /></button>
            <div
              className="details-page__content__image"
              style={(details?.backdrop_path || selected.backdrop_path) ? {
                backgroundImage: `linear-gradient(0deg, rgba(20,20,20,.98) 0%, rgba(20,20,20,.2) 78%, rgba(20,20,20,.08) 100%), url("${backdropUrl(details?.backdrop_path || selected.backdrop_path)}")`
              } : undefined}
            />
            <div className="details-page__content__body">
              {detailsLoading && <div className="details-loading"><LoaderCircle className="spin" /> Загружаем информацию</div>}
              <div className="details-page__content__heading">
                {(details?.poster_path || selected.poster_path) && (
                  <img
                    className="details-page__content__poster"
                    src={cardUrl(details?.poster_path || selected.poster_path)}
                    alt={mediaTitle(details || selected)}
                  />
                )}
                <div className="details-page__content__title">
                  <h2>{mediaTitle(details || selected)}</h2>
                  <div className="details-page__content__facts">
                  {releaseYear(details || selected) || 'Год неизвестен'}
                  {(details || selected).vote_average ? ` · ★ ${(details || selected).vote_average!.toFixed(1)}` : ''}
                  {details?.runtime ? ` · ${details.runtime} мин.` : ''}
                  {details?.number_of_seasons ? ` · ${details.number_of_seasons} сез.` : ''}
                  </div>
                </div>
              </div>
              {details?.tagline && <p className="details-page__content__tagline">{details.tagline}</p>}
              <div className="details-page__content__actions">
                <button className="details-action details-action--primary" onClick={() => void findTorrents()} disabled={torrentLoading}>
                  {torrentLoading ? <LoaderCircle className="spin" size={17} /> : <Play size={17} fill="currentColor" />}
                  Смотреть
                </button>
                <button className={`details-action details-action--secondary${isSaved ? ' details-action--saved' : ''}`} onClick={toggleSaved}>
                  {isSaved ? <BookmarkCheck size={17} /> : <BookmarkPlus size={17} />}
                  {isSaved ? 'В моём списке' : 'В мой список'}
                </button>
              </div>
              {detailsError && <p className="details-error">{detailsError}</p>}
              {torrentError && <p className="details-error">{torrentError}</p>}
              {torrentResults.length > 0 && (
                <div className="details-torrents">
                  <h3>Выберите раздачу</h3>
                  {torrentResults.map((torrent) => (
                    <button
                      className="details-torrent"
                      key={torrent.id}
                      onClick={() => void playSelectedTorrent(torrent)}
                      disabled={torrentLoading || !torrent.magnetUri}
                    >
                      <span className="details-torrent__main">
                        <strong>{torrent.title}</strong>
                        <small>{torrent.tracker || torrent.category || 'Источник'} · {torrent.size ? `${(torrent.size / 1024 ** 3).toFixed(2)} ГБ` : 'Размер неизвестен'}</small>
                      </span>
                      <span className="details-torrent__seeders">{torrent.seeders} сидов</span>
                    </button>
                  ))}
                </div>
              )}
              {details?.overview || selected.overview
                ? <p className="details-page__content__overview">{details?.overview || selected.overview}</p>
                : !detailsLoading && <p className="details-page__content__overview">Описание пока недоступно.</p>}
              {details?.genres?.length ? <div className="details-genres">{details.genres.map((genre) => <span key={genre.id}>{genre.name}</span>)}</div> : null}
              <section className="details-similar">
                <h3>Похожие</h3>
                {similarLoading ? (
                  <div className="details-similar__loading"><LoaderCircle className="spin" size={18} /> Загружаем рекомендации</div>
                ) : similarError ? (
                  <p className="details-error">{similarError}</p>
                ) : similar.length ? (
                  <div className="details-similar__rail">
                    {similar.map((item) => (
                      <button className="details-similar-card" key={item.id} onClick={() => void openDetails(item)}>
                        {item.poster_path
                          ? <img src={cardUrl(item.poster_path)} alt="" loading="lazy" />
                          : <span className="details-similar-card__fallback">{mediaTitle(item)}</span>}
                        <span className="details-similar-card__title">{mediaTitle(item)}</span>
                        <span className="details-similar-card__year">{releaseYear(item)}{item.vote_average ? ` · ★ ${item.vote_average.toFixed(1)}` : ''}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="details-similar__empty">Похожих материалов пока нет.</p>
                )}
              </section>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
