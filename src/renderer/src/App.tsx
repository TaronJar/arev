import { useMemo, useState, type FormEvent } from 'react'
import type { FilterState, TorrentResult } from './types/catalog'
import { getFilterOptions, filterTorrents } from './services/torrentFilters'
import { AppHeader } from './components/layout/AppHeader'
import { AppFooter } from './components/layout/AppFooter'
import { SearchForm } from './components/search/SearchForm'
import { SearchStatus } from './components/search/SearchStatus'
import { FiltersPanel } from './components/filters/FiltersPanel'
import { TorrentList } from './components/catalog/TorrentList'

const initialFilters: FilterState = {
  qualities: [],
  voices: [],
  videoTypes: [],
  contentTypes: [],
  trackers: [],
  minimumSeeders: '0',
  sortMode: 'seeders'
}

export default function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TorrentResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [filters, setFilters] = useState<FilterState>(initialFilters)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const searchQuery = query.trim()
    if (!searchQuery || loading) return

    setLoading(true)
    setError('')
    setResults([])
    setSearched(false)
    setFilters(initialFilters)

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

  const filterOptions = useMemo(() => getFilterOptions(results), [results])
  const filteredResults = useMemo(() => filterTorrents(results, filters), [results, filters])

  function updateFilter<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return (
    <main className="app-shell">
      <AppHeader />

      <section className="search-view">
        <div className="intro">
          <span className="eyebrow">YOUR PERSONAL STREAMING SPACE</span>
          <h1>Что будем<br /><span>смотреть?</span></h1>
          <p>Найди фильм или сериал. Выбери раздачу. Смотри.</p>
        </div>

        <SearchForm query={query} loading={loading} onQueryChange={setQuery} onSubmit={handleSubmit} />
        <SearchStatus loading={loading} />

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
                <FiltersPanel
                  options={filterOptions}
                  filters={filters}
                  onChange={updateFilter}
                  onReset={() => setFilters(initialFilters)}
                />
                <TorrentList torrents={filteredResults} />
              </div>
            )}
          </section>
        )}

        <canvas id="mpv-canvas" className="video-canvas" hidden />
      </section>

      <AppFooter />
    </main>
  )
}
