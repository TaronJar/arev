import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, WheelEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Info,
  LoaderCircle,
  Play,
  Search,
  X,
  Minus,
  Square,
  X as CloseIcon
} from 'lucide-react'
import type { TmdbDetails, TmdbHomeData, TmdbMedia } from '../../../../shared/tmdb'
import './home.css'

const IMAGE_BASE = 'https://image.tmdb.org/t/p/'
const backdropUrl = (path?: string | null) => path ? IMAGE_BASE + 'original' + path : ''
const cardUrl = (path?: string | null) => path ? IMAGE_BASE + 'w500' + path : ''

type Shelf = {
  id: string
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

function MovieRow({ shelf, onSelect }: { shelf: Shelf; onSelect: (item: TmdbMedia) => void }) {
  const railRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  useEffect(() => {
    const rail = railRef.current
    if (!rail) return

    const updateEdges = () => {
      setCanScrollLeft(rail.scrollLeft > 2)
      setCanScrollRight(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2)
    }

    updateEdges()
    rail.addEventListener('scroll', updateEdges, { passive: true })
    const observer = new ResizeObserver(updateEdges)
    observer.observe(rail)
    if (rail.firstElementChild) observer.observe(rail.firstElementChild)

    return () => {
      rail.removeEventListener('scroll', updateEdges)
      observer.disconnect()
    }
  }, [shelf.items.length])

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
        <div className="movie-row__arrows">
          <button aria-label="Прокрутить влево" onClick={() => move(-1)}><ChevronLeft /></button>
          <button aria-label="Прокрутить вправо" onClick={() => move(1)}><ChevronRight /></button>
        </div>
      </div>
      <div
        className="movie-row__viewport"
        data-scroll-left={canScrollLeft}
        data-scroll-right={canScrollRight}
      >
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
        {Array.from({ length: 6 }, (_, index) => <span className="skeleton-card" key={index} />)}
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
  const [heroIndex, setHeroIndex] = useState(0)
  const [heroHovered, setHeroHovered] = useState(false)
  const [previousHeroIndex, setPreviousHeroIndex] = useState<number | null>(null)
  const [selected, setSelected] = useState<TmdbMedia | null>(null)
  const [details, setDetails] = useState<TmdbDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')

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
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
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

  const openDetails = async (item: TmdbMedia) => {
    setSelected(item)
    setDetails(null)
    setDetailsError('')
    setDetailsLoading(true)
    try {
      const mediaType = item.media_type === 'tv' || item.name ? 'tv' : 'movie'
      setDetails(await window.arev.getTmdbDetails(item.id, mediaType))
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : 'Не удалось загрузить описание.')
    } finally {
      setDetailsLoading(false)
    }
  }

  const closeDetails = () => {
    setSelected(null)
    setDetails(null)
  }

  useEffect(() => {
    if (!selected) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDetails()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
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

      <main>
        {loading && !data ? (
          <>
            <div className="hero hero--loading"><div className="hero__loading-glow" /></div>
            <div className="home-content">
              {['В тренде', 'Популярное', 'Высокий рейтинг', 'Фантастика'].map((title) => <SkeletonRow key={title} title={title} />)}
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

            <div className="home-content">
              {error && <div className="inline-error">{error} <button onClick={() => void loadHome(true)}>Обновить</button></div>}
              {visibleShelves.length ? visibleShelves.map((shelf) => <MovieRow key={shelf.id} shelf={shelf} onSelect={(item) => void openDetails(item)} />) : (
                <div className="empty-search">Ничего не найдено по запросу «{search}»</div>
              )}
            </div>
          </>
        )}
      </main>

      {selected && (
        <div className="details-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDetails() }}>
          <section className="details-panel" role="dialog" aria-modal="true" aria-label={mediaTitle(selected)}>
            <button className="details-panel__close" onClick={closeDetails} aria-label="Закрыть"><X /></button>
            <div className="details-panel__image" style={selected.backdrop_path ? { backgroundImage: `linear-gradient(0deg, #181818 0%, transparent 85%), url("${backdropUrl(selected.backdrop_path)}")` } : undefined} />
            <div className="details-panel__body">
              {detailsLoading ? <div className="details-loading"><LoaderCircle className="spin" /> Загружаем информацию</div> : (
                <>
                  <h2>{mediaTitle(details || selected)}</h2>
                  <div className="details-panel__facts">
                    {releaseYear(details || selected)}
                    {(details || selected).vote_average ? ` · ★ ${(details || selected).vote_average!.toFixed(1)}` : ''}
                    {details?.runtime ? ` · ${details.runtime} мин.` : ''}
                    {details?.number_of_seasons ? ` · ${details.number_of_seasons} сез.` : ''}
                  </div>
                  <p>{details?.overview || selected.overview || 'Описание пока недоступно.'}</p>
                  {details?.genres?.length ? <div className="details-genres">{details.genres.map((genre) => <span key={genre.id}>{genre.name}</span>)}</div> : null}
                  {detailsError && <p className="details-error">{detailsError}</p>}
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
