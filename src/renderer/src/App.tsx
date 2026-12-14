import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { FilterState, TorrentResult } from './types/catalog'
import { getFilterOptions, filterTorrents } from './services/torrentFilters'
import { AppHeader } from './components/layout/AppHeader'
import { MediaInfoPanel } from './components/layout/MediaInfoPanel'
import { SearchForm } from './components/search/SearchForm'
import { SearchStatus } from './components/search/SearchStatus'
import { FiltersPanel } from './components/filters/FiltersPanel'
import { TorrentList } from './components/catalog/TorrentList'
import { CustomSelect } from './components/CustomSelect'
import { PlayerView } from './components/player/PlayerView'

const initialFilters: FilterState = {
  qualities: [],
  voices: [],
  videoTypes: [],
  contentTypes: [],
  trackers: [],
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
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [jacRedUrl, setJacRedUrl] = useState('https://jac.red')
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [playerOpen, setPlayerOpen] = useState(false)
  const [playingTitle, setPlayingTitle] = useState('')
  const [playbackLoading, setPlaybackLoading] = useState(false)
  const [playbackError, setPlaybackError] = useState('')

  useEffect(() => {
    void window.arev.getJacRedSettings().then((settings) => setJacRedUrl(settings.baseUrl)).catch(() => {
      setSettingsMessage('Не удалось загрузить настройки источника.')
    })
  }, [])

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
  const activeFilterCount = filters.qualities.length + filters.voices.length + filters.videoTypes.length + filters.contentTypes.length + filters.trackers.length

  function updateFilter<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  async function testJacRedServer() {
    setSettingsBusy(true)
    setSettingsMessage('Проверяем API JacRed…')
    try {
      await window.arev.testJacRedServer(jacRedUrl)
      setSettingsMessage('API JacRed отвечает.')
    } catch (cause) {
      setSettingsMessage(cause instanceof Error ? cause.message : 'Сервер не отвечает.')
    } finally {
      setSettingsBusy(false)
    }
  }

  async function saveJacRedServer() {
    setSettingsBusy(true)
    setSettingsMessage('')
    try {
      const result = await window.arev.saveJacRedSettings(jacRedUrl)
      setJacRedUrl(result.baseUrl)
      setSettingsMessage('Адрес источника сохранён.')
      setError('')
      setSettingsOpen(false)
    } catch (cause) {
      setSettingsMessage(cause instanceof Error ? cause.message : 'Не удалось сохранить адрес.')
    } finally {
      setSettingsBusy(false)
    }
  }

  async function handlePlayTorrent(torrent: TorrentResult) {
    setPlayingTitle(torrent.title)
    setPlaybackError('')
    setPlaybackLoading(true)
    setPlayerOpen(true)
    try {
      const result = await window.arev.playTorrent(torrent.magnetUri, torrent.title)
      setPlayingTitle(result.title)
    } catch (cause) {
      setPlaybackError(cause instanceof Error ? cause.message : 'Не удалось запустить раздачу.')
    } finally {
      setPlaybackLoading(false)
    }
  }

  async function handlePlayerBack() {
    await window.arev.stopPlayer().catch(() => undefined)
    setPlayerOpen(false)
    setPlaybackError('')
  }

  return (
    <main className="app-shell">
      {!playerOpen && (
        <>
          <AppHeader onOpenSettings={() => { setSettingsMessage(''); setSettingsOpen(true) }} />
          <section className="search-view">
            <div className="catalog-workspace">
              <MediaInfoPanel query={query} searched={searched && !error} />

              <section className="catalog-main">
                <div className="catalog-toolbar">
                  <SearchForm query={query} loading={loading} onQueryChange={setQuery} onSubmit={handleSubmit} />
                  {searched && !error && <div className="catalog-toolbar-actions">
                    <div className="catalog-sort-control">
                      <CustomSelect
                        ariaLabel="Порядок результатов"
                        value={filters.sortMode}
                        onChange={(value) => updateFilter('sortMode', value)}
                        options={[
                          { value: 'seeders', label: 'По сидам' },
                          { value: 'size', label: 'По размеру' },
                          { value: 'quality', label: 'По качеству' }
                        ]}
                      />
                    </div>
                    <button className={filtersOpen ? 'filter-trigger is-open' : 'filter-trigger'} type="button" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog" aria-expanded={filtersOpen}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4" /></svg>
                      <span>Фильтр</span>
                      {activeFilterCount > 0 && <span className="filter-trigger-count">{activeFilterCount}</span>}
                    </button>
                  </div>}
                </div>

                <SearchStatus loading={loading} />
                {error && <div className="search-error"><span>{error}</span><button type="button" onClick={() => { setSettingsMessage(''); setSettingsOpen(true) }}>Настроить источник</button></div>}

                {searched && !error && (
                  <section className="results-section" aria-live="polite">
                    <div className="results-heading">
                      <h2>Раздачи</h2>
                      <span className="results-total">{filteredResults.length}</span>
                    </div>

                    {results.length === 0 ? (
                      <p className="empty-results">По этому запросу ничего не найдено.</p>
                    ) : (
                      <div className="catalog-results">
                        <div className="catalog-scroll">
                          <TorrentList torrents={filteredResults} onPlay={handlePlayTorrent} />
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

                {settingsOpen && (
                  <div className="source-settings-layer" role="presentation" onMouseDown={(event) => {
                    if (event.target === event.currentTarget) setSettingsOpen(false)
                  }}>
                    <section className="source-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="source-settings-title">
                      <div className="source-settings-heading">
                        <div><span className="source-settings-kicker">AREV · ИСТОЧНИКИ</span><h2 id="source-settings-title">Сервер поиска</h2></div>
                        <button className="source-settings-close" type="button" onClick={() => setSettingsOpen(false)} aria-label="Закрыть">×</button>
                      </div>
                      <p className="source-settings-description">Укажи адрес совместимого сервера JacRed. Новый адрес сохранится и будет использоваться для следующих поисков.</p>
                      <label className="source-settings-label" htmlFor="jacred-server-url">Адрес сервера</label>
                      <input id="jacred-server-url" className="source-settings-input" type="url" value={jacRedUrl} onChange={(event) => setJacRedUrl(event.target.value)} placeholder="https://jac.red" spellCheck={false} />
                      <div className="source-settings-actions">
                        <button type="button" className="source-settings-secondary" onClick={() => void testJacRedServer()} disabled={settingsBusy || !jacRedUrl.trim()}>Проверить</button>
                        <button type="button" className="source-settings-primary" onClick={() => void saveJacRedServer()} disabled={settingsBusy || !jacRedUrl.trim()}>Сохранить</button>
                      </div>
                      {settingsMessage && <p className="source-settings-message" role="status">{settingsMessage}</p>}
                      <p className="source-settings-note">Если сервер перестанет отвечать, Arev покажет ошибку с его адресом. Здесь можно заменить адрес без обновления приложения.</p>
                    </section>
                  </div>
                )}
              </section>
            </div>
          </section>
        </>
      )}

      {playerOpen && <PlayerView title={playingTitle} loading={playbackLoading} error={playbackError} onBack={() => void handlePlayerBack()} />}
    </main>
  )
}
