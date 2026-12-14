import { useEffect, useState } from 'react'
import { RefreshCw, Settings2 } from 'lucide-react'
import type { TmdbHomeData, TmdbMedia, TmdbHomeRow } from '../../../../shared/tmdb'

interface HomeViewProps {
  onOpenSettings: () => void
}

const IMAGE_MIRRORS = [
  'https://imagetmdb.com/t/p/w500',
  'https://nl.imagetmdb.com/t/p/w500',
  'https://pl.imagetmdb.com/t/p/w500'
]

function mediaTitle(media: TmdbMedia): string {
  return media.title || media.name || 'Без названия'
}

function mediaYear(media: TmdbMedia): string {
  const date = media.release_date || media.first_air_date
  return date ? date.slice(0, 4) : ''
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

function MediaRow({ row }: { row: TmdbHomeRow }) {
  return (
    <section className="tmdb-row" aria-label={row.title}>
      <div className="tmdb-row-heading">
        <h2>{row.title}</h2>
        <span>{row.items.length}</span>
      </div>
      <div className="tmdb-row-scroller">
        {row.items.map((media) => (
          <article className="tmdb-card" key={`${row.id}-${media.id}`}>
            <Poster media={media} />
            <div className="tmdb-card-copy">
              <h3 title={mediaTitle(media)}>{mediaTitle(media)}</h3>
              <span>{mediaYear(media)}</span>
            </div>
          </article>
        ))}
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

export function HomeView({ onOpenSettings }: HomeViewProps) {
  const [home, setHome] = useState<TmdbHomeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  useEffect(() => {
    void loadHome()
  }, [])

  return (
    <section className="home-screen">
      <header className="home-topbar">
        <a className="home-brand" href="#" aria-label="Arev, главная">AREV<span>.</span></a>
        <div className="home-topbar-actions">
          <button
            className="home-settings"
            type="button"
            onClick={() => void loadHome(true)}
            aria-label="Обновить каталог"
            title="Обновить каталог"
            disabled={loading}
          >
            <RefreshCw size={17} className={loading ? 'is-spinning' : ''} />
          </button>
          <button
            className="home-settings"
            type="button"
            onClick={onOpenSettings}
            aria-label="Настройки источника"
            title="Настройки источника"
          >
            <Settings2 size={19} />
          </button>
        </div>
      </header>
      <main className="home-canvas" aria-label="Главная страница Arev">
        {loading && !home && <LoadingRows />}
        {error && (
          <div className="tmdb-error" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => void loadHome(true)}>Повторить</button>
          </div>
        )}
        {home && (
          <div className="tmdb-home-rows">
            {home.rows.map((row) => <MediaRow row={row} key={row.id} />)}
          </div>
        )}
        {loading && home && <span className="tmdb-refresh-indicator">Обновление каталога…</span>}
      </main>
    </section>
  )
}
