import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { TorrentResult } from '../../shared/jacred'

type SortMode = 'seeders' | 'size' | 'quality'

function formatSize(bytes: number): string {
  if (!bytes) return ''
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
  let size = bytes
  let unit = 0

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit += 1
  }

  return size.toFixed(unit === 0 ? 0 : 1) + ' ' + units[unit]
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ru'))
}

export default function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TorrentResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [qualities, setQualities] = useState<number[]>([])
  const [voices, setVoices] = useState<string[]>([])
  const [videoTypes, setVideoTypes] = useState<string[]>([])
  const [contentTypes, setContentTypes] = useState<string[]>([])
  const [trackers, setTrackers] = useState<string[]>([])
  const [minimumSeeders, setMinimumSeeders] = useState('0')
  const [sortMode, setSortMode] = useState<SortMode>('seeders')
  const [visibleCount, setVisibleCount] = useState(20)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const searchQuery = query.trim()
    if (!searchQuery || loading) return

    setLoading(true)
    setError('')
    setResults([])
    setSearched(false)
    setQualities([])
    setVoices([])
    setVideoTypes([])
    setContentTypes([])
    setTrackers([])
    setMinimumSeeders('0')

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

  const filterOptions = useMemo(() => ({
    qualities: Array.from(new Set(results.map((item) => item.metadata.quality).filter((value): value is number => typeof value === 'number'))).sort((a, b) => a - b),
    voices: uniqueSorted(results.flatMap((item) => item.metadata.voices)),
    videoTypes: uniqueSorted(results.map((item) => item.metadata.videoType || '')),
    contentTypes: uniqueSorted(results.flatMap((item) => item.metadata.contentTypes)),
    trackers: uniqueSorted(results.flatMap((item) => item.tracker.split(',').map((value) => value.trim())))
  }), [results])

  const filteredResults = useMemo(() => {
    const minimum = Math.max(0, Number(minimumSeeders) || 0)
    const filtered = results.filter((item) => {
      if (qualities.length && !qualities.includes(item.metadata.quality || 0)) return false
      if (voices.length && !voices.some((voice) => item.metadata.voices.includes(voice))) return false
      if (videoTypes.length && !videoTypes.includes(item.metadata.videoType || '')) return false
      if (contentTypes.length && !contentTypes.some((type) => item.metadata.contentTypes.includes(type))) return false
      if (trackers.length && !trackers.some((tracker) => item.tracker.split(',').map((value) => value.trim()).includes(tracker))) return false
      if (item.seeders < minimum) return false
      return true
    })

    return filtered.sort((a, b) => {
      if (sortMode === 'size') return b.size - a.size
      if (sortMode === 'quality') return (b.metadata.quality || 0) - (a.metadata.quality || 0)
      return b.seeders - a.seeders
    })
  }, [results, qualities, voices, videoTypes, contentTypes, trackers, minimumSeeders, sortMode])

  useEffect(() => {
    setVisibleCount(20)
  }, [filteredResults])

  useEffect(() => {
    const sentinel = loadMoreRef.current
    if (!sentinel || visibleCount >= filteredResults.length) return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((current) => Math.min(current + 20, filteredResults.length))
      }
    }, { rootMargin: '500px 0px' })

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [visibleCount, filteredResults.length])

  const visibleResults = filteredResults.slice(0, visibleCount)

  function toggleNumber(value: number, current: number[], update: (next: number[]) => void) {
    update(current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value])
  }

  function toggleString(value: string, current: string[], update: (next: string[]) => void) {
    update(current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value])
  }

  const hasFilters = qualities.length + voices.length + videoTypes.length + contentTypes.length + trackers.length > 0 || Number(minimumSeeders) > 0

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
              <button className="clear-button" type="button" onClick={() => setQuery('')} aria-label="Очистить поиск">×</button>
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
              <span>{filteredResults.length} / {results.length}</span>
            </div>

            {results.length === 0 ? (
              <p className="empty-results">По этому запросу ничего не найдено.</p>
            ) : (
              <div className="catalog-layout">
                <aside className="filters-panel">
                  <div className="filters-title">
                    <h3>Фильтры</h3>
                    {hasFilters && (
                      <button type="button" className="reset-filters" onClick={() => {
                        setQualities([])
                        setVoices([])
                        setVideoTypes([])
                        setContentTypes([])
                        setTrackers([])
                        setMinimumSeeders('0')
                      }}>Сбросить</button>
                    )}
                  </div>

                  {filterOptions.qualities.length > 0 && (
                    <FilterGroup title="Качество">
                      {filterOptions.qualities.map((quality) => (
                        <label className="filter-option" key={quality}>
                          <input type="checkbox" checked={qualities.includes(quality)} onChange={() => toggleNumber(quality, qualities, setQualities)} />
                          <span>{quality}p</span>
                        </label>
                      ))}
                    </FilterGroup>
                  )}

                  {filterOptions.voices.length > 0 && (
                    <FilterGroup title="Озвучка">
                      {filterOptions.voices.map((voice) => (
                        <label className="filter-option" key={voice}>
                          <input type="checkbox" checked={voices.includes(voice)} onChange={() => toggleString(voice, voices, setVoices)} />
                          <span>{voice}</span>
                        </label>
                      ))}
                    </FilterGroup>
                  )}

                  {filterOptions.videoTypes.length > 0 && (
                    <FilterGroup title="Тип видео">
                      {filterOptions.videoTypes.map((type) => (
                        <label className="filter-option" key={type}>
                          <input type="checkbox" checked={videoTypes.includes(type)} onChange={() => toggleString(type, videoTypes, setVideoTypes)} />
                          <span>{type}</span>
                        </label>
                      ))}
                    </FilterGroup>
                  )}

                  {filterOptions.contentTypes.length > 0 && (
                    <FilterGroup title="Тип контента">
                      {filterOptions.contentTypes.map((type) => (
                        <label className="filter-option" key={type}>
                          <input type="checkbox" checked={contentTypes.includes(type)} onChange={() => toggleString(type, contentTypes, setContentTypes)} />
                          <span>{type}</span>
                        </label>
                      ))}
                    </FilterGroup>
                  )}

                  {filterOptions.trackers.length > 0 && (
                    <FilterGroup title="Трекер">
                      {filterOptions.trackers.map((tracker) => (
                        <label className="filter-option" key={tracker}>
                          <input type="checkbox" checked={trackers.includes(tracker)} onChange={() => toggleString(tracker, trackers, setTrackers)} />
                          <span>{tracker}</span>
                        </label>
                      ))}
                    </FilterGroup>
                  )}

                  <FilterGroup title="Минимум сидов">
                    <input className="seed-input" type="number" min="0" value={minimumSeeders} onChange={(event) => setMinimumSeeders(event.target.value)} />
                  </FilterGroup>

                  <FilterGroup title="Сортировка">
                    <select className="sort-select" value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)}>
                      <option value="seeders">Сначала больше сидов</option>
                      <option value="size">Сначала больший размер</option>
                      <option value="quality">Сначала выше качество</option>
                    </select>
                  </FilterGroup>
                </aside>

                <div className="torrent-grid">
                  {filteredResults.length === 0 ? (
                    <p className="empty-results">Нет раздач с такими параметрами.</p>
                  ) : visibleResults.map((torrent) => (
                    <article className="torrent-card" key={torrent.id}>
                      <h3>{torrent.title}</h3>
                      <div className="torrent-badges">
                        {typeof torrent.metadata.quality === 'number' && <span className="torrent-badge quality">{torrent.metadata.quality}p</span>}
                        {torrent.metadata.videoType && <span className="torrent-badge">{torrent.metadata.videoType}</span>}
                        {torrent.metadata.voices.map((voice) => <span className="torrent-badge voice" key={voice}>{voice}</span>)}
                      </div>
                      <div className="torrent-card-bottom">
                        <div className="torrent-size">{torrent.metadata.sizeName || formatSize(torrent.size)}</div>
                        <div className="torrent-stats">
                          <span className="seeders" title="Сиды">↑ {torrent.seeders}</span>
                          <span title="Пиры">↓ {torrent.peers}</span>
                        </div>
                      </div>
                      <div className="torrent-sources">
                        {torrent.tracker || 'Источник не указан'}
                        {torrent.metadata.contentTypes.length > 0 && <span> · {torrent.metadata.contentTypes.join(', ')}</span>}
                      </div>
                    </article>
                  ))}
                  {visibleCount < filteredResults.length && (
                    <div className="lazy-sentinel" ref={loadMoreRef} aria-hidden="true" />
                  )}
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

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="filter-group">
      <h4>{title}</h4>
      <div className="filter-options">{children}</div>
    </section>
  )
}
