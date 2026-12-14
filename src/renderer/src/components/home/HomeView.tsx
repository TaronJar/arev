import { useEffect, useState, type KeyboardEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { TmdbDetails, TmdbHomeData, TmdbMedia, TmdbHomeRow } from '../../../../shared/tmdb'

const IMAGE_MIRRORS = [
  'https://imagetmdb.com/t/p/w500',
  'https://nl.imagetmdb.com/t/p/w500',
  'https://pl.imagetmdb.com/t/p/w500'
]
const BACKDROP_MIRRORS = [
  'https://imagetmdb.com/t/p/w1280',
  'https://nl.imagetmdb.com/t/p/w1280',
  'https://pl.imagetmdb.com/t/p/w1280'
]

type MediaType = 'movie' | 'tv'

function mediaTitle(media: TmdbMedia): string {
  return media.title || media.name || 'Без названия'
}

function mediaYear(media: TmdbMedia): string {
  const date = media.release_date || media.first_air_date
  return date ? date.slice(0, 4) : ''
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    Released: 'Вышел',
    'Returning Series': 'Выходит',
    Ended: 'Завершён',
    Canceled: 'Отменён',
    'In Production': 'В производстве',
    Planned: 'Запланирован',
    Pilot: 'Пилот',
    'Post Production': 'Постпродакшн'
  }
  return labels[status] || status
}

function Poster({ media }: { media: TmdbMedia }) {
  const [mirrorIndex, setMirrorIndex] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setMirrorIndex(0)
    setFailed(false)
  }, [media.poster_path])

  const imageUrl = media.poster_path
    ? `${IMAGE_MIRRORS[mirrorIndex]}${media.poster_path.startsWith('/') ? media.poster_path : `/${media.poster_path}`}`
    : ''

  return (
    <div className="tmdb-poster">
      {imageUrl && !failed ? (
        <img
          src={imageUrl}
          alt={mediaTitle(media)}
          loading="lazy"
          onError={() => {
            if (mirrorIndex < IMAGE_MIRRORS.length - 1) setMirrorIndex((current) => current + 1)
            else setFailed(true)
          }}
        />
      ) : (
        <div className="tmdb-poster-fallback" aria-label="Постер недоступен">
          <span>AREV</span>
        </div>
      )}
      {typeof media.vote_average === 'number' && media.vote_average > 0 && (
        <span className="tmdb-rating">{media.vote_average.toFixed(1)}</span>
      )}
    </div>
  )
}

function MediaRow({ row, rowIndex, onSelect }: { row: TmdbHomeRow; rowIndex: number; onSelect: (media: TmdbMedia, type: MediaType) => void }) {
  function handleCardKeyDown(event: KeyboardEvent<HTMLButtonElement>, cardIndex: number) {
    const direction = event.key === 'ArrowLeft' ? [0, -1] : event.key === 'ArrowRight' ? [0, 1] : event.key === 'ArrowUp' ? [-1, 0] : event.key === 'ArrowDown' ? [1, 0] : null
    if (!direction) return
    event.preventDefault()
    const rowCount = document.querySelectorAll('[data-media-row]').length
    const nextRow = Math.max(0, Math.min(rowIndex + direction[0], rowCount - 1))
    const targetRow = document.querySelector<HTMLElement>('[data-media-row="' + nextRow + '"]')
    const targetCards = targetRow?.querySelectorAll<HTMLButtonElement>('[data-media-card]') 
    if (!targetCards?.length) return
    const nextIndex = direction[0] === 0
      ? Math.max(0, Math.min(cardIndex + direction[1], targetCards.length - 1))
      : Math.min(cardIndex, targetCards.length - 1)
    const next = targetCards[nextIndex]
    next?.focus({ preventScroll: true })
    next?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }
  return (
    <section className="tmdb-row" aria-label={row.title} data-media-row={rowIndex}>
      <div className="tmdb-row-heading">
        <h2>{row.title}</h2>
        <span>{row.items.length}</span>
      </div>
      <div className="tmdb-row-scroller">
        {row.items.map((media, cardIndex) => {
          const mediaType: MediaType = row.id === 'tv' ? 'tv' : row.id === 'movies' ? 'movie' : media.media_type === 'tv' ? 'tv' : 'movie'
          return (
            <button
              className="tmdb-card"
              data-media-card={cardIndex}
              key={`${row.id}-${media.id}`}
              type="button"
              onClick={() => onSelect(media, mediaType)}
              onKeyDown={(event) => handleCardKeyDown(event, cardIndex)}
              aria-label={`Подробнее: ${mediaTitle(media)}`}
            >
              <Poster media={media} />
              <div className="tmdb-card-copy">
                <h3 title={mediaTitle(media)}>{mediaTitle(media)}</h3>
                <span>{mediaYear(media)}</span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function LoadingRows() {
  return (
    <div className="tmdb-loading" aria-label="Загрузка каталога">
      {[0, 1, 2].map((row) => (
        <section className="tmdb-row" key={row}>
          <div className="tmdb-skeleton-heading" />
          <div className="tmdb-skeleton-track">
            {[0, 1, 2, 3, 4, 5].map((item) => <div className="tmdb-skeleton-card" key={item} />)}
          </div>
        </section>
      ))}
    </div>
  )
}

function DetailView({
  media,
  mediaType,
  details,
  loading,
  error,
  onBack
}: {
  media: TmdbMedia
  mediaType: MediaType
  details: TmdbDetails | null
  loading: boolean
  error: string
  onBack: () => void
}) {
  const [backdropIndex, setBackdropIndex] = useState(0)
  const backdropPath = details?.backdrop_path || media.backdrop_path
  const backdropUrl = backdropPath
    ? `${BACKDROP_MIRRORS[backdropIndex]}${backdropPath.startsWith('/') ? backdropPath : `/${backdropPath}`}`
    : ''

  useEffect(() => setBackdropIndex(0), [backdropPath])

  const title = details ? mediaTitle(details) : mediaTitle(media)
  const date = details?.release_date || details?.first_air_date || media.release_date || media.first_air_date
  const runtime = details?.runtime || details?.episode_run_time?.[0]
  const meta = [
    date?.slice(0, 4),
    runtime ? `${runtime} мин.` : '',
    details?.number_of_seasons ? `${details.number_of_seasons} сез.` : '',
    details?.genres?.map((genre) => genre.name).join(' · ')
  ].filter(Boolean)

  return (
    <section className="tmdb-detail">
      <div className="tmdb-detail-backdrop">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt=""
            onError={() => setBackdropIndex((index) => index < BACKDROP_MIRRORS.length - 1 ? index + 1 : index)}
          />
        )}
      </div>
      <div className="tmdb-detail-content">
        <button className="tmdb-back-button" type="button" onClick={onBack}>
          <ArrowLeft size={17} /> Назад к каталогу
        </button>
        <div className="tmdb-detail-main">
          <div className="tmdb-detail-poster"><Poster media={media} /></div>
          <div className="tmdb-detail-copy">
            <span className="tmdb-detail-kicker">{mediaType === 'tv' ? 'СЕРИАЛ' : 'ФИЛЬМ'}</span>
            <h1>{title}</h1>
            {details?.tagline && <p className="tmdb-detail-tagline">{details.tagline}</p>}
            <div className="tmdb-detail-meta">
              {typeof (details?.vote_average ?? media.vote_average) === 'number' && (details?.vote_average ?? media.vote_average)! > 0 && (
                <span className="tmdb-detail-rating">★ {(details?.vote_average ?? media.vote_average)!.toFixed(1)}</span>
              )}
              {meta.map((item) => <span key={item}>{item}</span>)}
            </div>
            <h2>Описание</h2>
            {loading ? (
              <p className="tmdb-detail-muted">Загружаем информацию…</p>
            ) : error ? (
              <p className="tmdb-detail-error">{error}</p>
            ) : (
              <p className="tmdb-detail-overview">{details?.overview || media.overview || 'Описание пока недоступно.'}</p>
            )}
            {details?.status && <p className="tmdb-detail-status">Статус: {statusLabel(details.status)}</p>}
          </div>
        </div>
      </div>
    </section>
  )
}

export function HomeView() {
  const [home, setHome] = useState<TmdbHomeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<{ media: TmdbMedia; type: MediaType } | null>(null)
  const [details, setDetails] = useState<TmdbDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')

  async function loadHome(forceRefresh = false) {
    setLoading(true)
    setError('')
    try {
      const data = await window.arev.getTmdbHome(forceRefresh)
      setHome(data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить каталог TMDB.')
    } finally {
      setLoading(false)
    }
  }

  async function openDetails(media: TmdbMedia, type: MediaType) {
    setSelected({ media, type })
    setDetails(null)
    setDetailsError('')
    setDetailsLoading(true)
    try {
      const data = await window.arev.getTmdbDetails(media.id, type)
      setDetails(data)
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : 'Не удалось загрузить информацию.')
    } finally {
      setDetailsLoading(false)
    }
  }

  function closeDetails() {
    setSelected(null)
    setDetails(null)
    setDetailsError('')
  }

  useEffect(() => {
    void loadHome()
  }, [])

  useEffect(() => {
    if (!selected) return
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') closeDetails()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [selected])

  return (
    <section className="home-screen">
      <main className="home-canvas" aria-label="Главная страница Arev">
        {selected ? (
          <DetailView
            media={selected.media}
            mediaType={selected.type}
            details={details}
            loading={detailsLoading}
            error={detailsError}
            onBack={closeDetails}
          />
        ) : (
          <>
            {loading && !home && <LoadingRows />}
            {error && (
              <div className="tmdb-error" role="alert">
                <p>{error}</p>
                <button type="button" onClick={() => void loadHome(true)}>Попробовать снова</button>
              </div>
            )}
            {home && (
              <div className="tmdb-home-rows">
                {home.rows.map((row, rowIndex) => <MediaRow row={row} rowIndex={rowIndex} key={row.id} onSelect={openDetails} />)}
              </div>
            )}
            {loading && home && <span className="tmdb-refresh-indicator">Обновляем каталог…</span>}
          </>
        )}
      </main>
    </section>
  )
}
