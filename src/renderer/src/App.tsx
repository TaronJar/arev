import { useState, type FormEvent } from 'react'
import type { TorrentResult } from '../../shared/jacred'

function formatSize(bytes: number): string {
  if (!bytes) return 'Размер неизвестен'
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
  let size = bytes
  let unit = 0

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit += 1
  }

  return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

export default function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TorrentResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const searchQuery = query.trim()
    if (!searchQuery || loading) return

    setLoading(true)
    setError('')
    setResults([])
    setSearched(false)

    try {
      const torrents = await window.arev.searchTorrents(searchQuery)
      setResults(torrents)
      setSearched(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось выполнить поиск JacRed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Arev home">arev<span>.</span></a>
        <span className="topbar-caption">DESKTOP</span>
      </header>

      <section className="search-view">
        <div className="intro">
          <span className="eyebrow">YOUR PERSONAL STREAMING SPACE</span>
          <h1>Что будем<br /><span>смотреть?</span></h1>
          <p>Найди фильм или сериал. Выбери раздачу. Смотри.</p>
        </div>

        <form className="search-form" onSubmit={handleSubmit}>
          <div className="search-input-wrap">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.2 4.2" />
            </svg>
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Название фильма или сериала"
              aria-label="Название фильма или сериала"
            />
            {query && (
              <button
                className="clear-button"
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
              >
                ×
              </button>
            )}
          </div>
          <button className="search-button" type="submit" disabled={!query.trim() || loading}>
            {loading ? 'Поиск…' : 'Найти'}
            {!loading && <span aria-hidden="true">↗</span>}
          </button>
        </form>

        <div className="search-hint">
          <span className="status-dot" />
          {loading ? 'Ищем раздачи в JacRed…' : 'Поиск через JacRed'}
        </div>

        {error && <p className="search-error">{error}</p>}

        {searched && !error && (
          <section className="results-section" aria-live="polite">
            <div className="results-heading">
              <h2>Найденные раздачи</h2>
              <span>{results.length}</span>
            </div>

            {results.length === 0 ? (
              <p className="empty-results">По этому запросу ничего не найдено.</p>
            ) : (
              <div className="results-list">
                {results.map((torrent) => (
                  <article className="torrent-row" key={torrent.id}>
                    <div className="torrent-main">
                      <h3>{torrent.title}</h3>
                      <div className="torrent-meta">
                        {torrent.tracker && <span>{torrent.tracker}</span>}
                        {torrent.category && <span>{torrent.category}</span>}
                        <span>{formatSize(torrent.size)}</span>
                      </div>
                    </div>
                    <div className="torrent-stats">
                      <span className="seeders" title="Сиды">↑ {torrent.seeders}</span>
                      <span title="Пиры">↓ {torrent.peers}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <canvas id="mpv-canvas" className="video-canvas" hidden />
      </section>

      <footer className="footer">
        <span>AREV <span className="footer-muted">·</span> 0.1.0</span>
        <span className="footer-muted">MADE FOR MOVIE NIGHTS</span>
      </footer>
    </main>
  )
}
