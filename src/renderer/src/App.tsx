import { useMemo, useState, type FormEvent } from 'react'
import type { FilterState, TorrentResult } from './types/catalog'
import { getFilterOptions, filterTorrents } from './services/torrentFilters'
import { AppHeader } from './components/layout/AppHeader'
import { AppFooter } from './components/layout/AppFooter'
import { MediaInfoPanel } from './components/layout/MediaInfoPanel'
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
  const [filtersOpen, setFiltersOpen] = useState(false)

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
  const activeFilterCount = filters.qualities.length + filters.voices.length + filters.videoTypes.length + filters.contentTypes.length + filters.trackers.length + (Number(filters.minimumSeeders) > 0 ? 1 : 0)

  function updateFilter<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return (
    <main className="app-shell">
      <AppHeader />

      <section className="search-view">
        <div className="catalog-workspace">
          <MediaInfoPanel query={query} searched={searched && !error} resultCount={results.length} />

          <section className="catalog-main">
            <div className="catalog-toolbar">
              <SearchForm query={query} loading={loading} onQueryChange={setQuery} onSubmit={handleSubmit} />
              {searched && !error && <button className={filtersOpen ? 'filter-trigger is-open' : 'filter-trigger'} type="button" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog" aria-expanded={filtersOpen}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4" /></svg>
                <span>Фильтр</span>
                {activeFilterCount > 0 && <span className="filter-trigger-count">{activeFilterCount}</span>}
              </button>}
            </div>

            <SearchStatus loading={loading} />
            {error && <p className="search-error">{error}</p>}

            {searched && !error && (
              <section className="results-section" aria-live="polite">
                <div className="results-heading">
                  <div>
                    <span className="results-kicker">КАТАЛОГ</span>
                    <h2>Найденные раздачи</h2>
                  </div>
                  <span className="results-total">{filteredResults.length} <small>/ {results.length}</small></span>
                </div>

                {results.length === 0 ? (
                  <p className="empty-results">По этому запросу ничего не найдено.</p>
                ) : (
                  <div className="catalog-results">
                    <div className="catalog-scroll">
                      <TorrentList torrents={filteredResults} />
                    </div>
                  </div>
                )}
              </section>
            )}

            {!searched && !loading && !error && (
              <div className="catalog-empty-state">
                <span className="empty-state-icon">⌕</span>
                <h2>Найдите, что посмотреть</h2>
                <p>Введите название фильма или сериала. Arev соберёт подходящие раздачи из подключённых источников.</p>
              </div>
            )}

            <FiltersPanel
              open={filtersOpen}
              options={filterOptions}
              filters={filters}
              onChange={updateFilter}
              onReset={() => setFilters(initialFilters)}
              onClose={() => setFiltersOpen(false)}
            />

            <canvas id="mpv-canvas" className="video-canvas" hidden />
          </section>
        </div>
      </section>

      <AppFooter />
    </main>
  )
}
