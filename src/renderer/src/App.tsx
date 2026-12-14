import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { FilterState, TorrentResult } from './types/catalog'
import { getFilterOptions, filterTorrents } from './services/torrentFilters'
import { MediaInfoPanel } from './components/layout/MediaInfoPanel'
import { SearchForm } from './components/search/SearchForm'
import { SearchStatus } from './components/search/SearchStatus'
import { FiltersPanel } from './components/filters/FiltersPanel'
import { TorrentList } from './components/catalog/TorrentList'
import { HomeView } from './components/home/HomeView'
import { Button } from './components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select'
import { PlayerView } from './components/player/PlayerView'
import { Home, Search, Settings2 } from 'lucide-react'

const ambientThemes = [
  { id: 'neutral', label: 'Нейтральный', color: '#c9c8c2' },
  { id: 'violet', label: 'Фиолетовый', color: '#9a79c4' },
  { id: 'emerald', label: 'Изумрудный', color: '#6f9d80' },
  { id: 'rose', label: 'Розовый', color: '#c98291' },
  { id: 'amber', label: 'Янтарный', color: '#c69a5d' },
  { id: 'crimson', label: 'Бордовый', color: '#a95b65' }
] as const

const initialFilters: FilterState = {
  qualities: [],
  voices: [],
  videoTypes: [],
  contentTypes: [],
  trackers: [],
  sortMode: 'seeders'
}

export default function App() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TorrentResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [ambientTheme, setAmbientTheme] = useState(() => {
    const saved = window.localStorage.getItem('arev-ambient-theme')
    return ambientThemes.some((theme) => theme.id === saved) ? saved as typeof ambientThemes[number]['id'] : 'neutral'
  })
  const [jacRedUrl, setJacRedUrl] = useState('https://jac.red')
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [playerOpen, setPlayerOpen] = useState(false)
  const [playingTitle, setPlayingTitle] = useState('')
  const [playbackLoading, setPlaybackLoading] = useState(false)
  const [playbackError, setPlaybackError] = useState('')

  useEffect(() => {
    window.localStorage.setItem('arev-ambient-theme', ambientTheme)
  }, [ambientTheme])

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
      setSearchOpen(true)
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

  const showHome = !searchOpen

  return (
    <main className={playerOpen ? 'app-shell player-mode' : 'app-shell'} data-ambient={ambientTheme}>
      <div className="arev-background" aria-hidden="true" />
      {!playerOpen && (
        <div className="lampa-shell">
          <aside className="lampa-sidebar">
            <button className="lampa-brand" type="button" onClick={() => { setSearchOpen(false); setSearched(false) }} aria-label="Arev, главная">arev<span>.</span></button>
            <div className="lampa-nav-group">
              <span className="lampa-nav-caption">МЕДИАТЕКА</span>
              <button className={!searchOpen ? 'lampa-nav-item active' : 'lampa-nav-item'} type="button" onClick={() => { setSearchOpen(false); setSearched(false) }}>
                <Home size={18} /><span>Главная</span>
              </button>
              <button className={searchOpen ? 'lampa-nav-item active' : 'lampa-nav-item'} type="button" onClick={() => setSearchOpen(true)}>
                <Search size={18} /><span>Поиск раздач</span>
              </button>
            </div>
            <div className="lampa-sidebar-bottom">
              <button className="lampa-nav-item" type="button" onClick={() => { setSettingsMessage(''); setSettingsOpen(true) }}>
                <Settings2 size={18} /><span>Настройки</span>
              </button>
              <span className="lampa-version">AREV DESKTOP</span>
            </div>
          </aside>
          <section className="lampa-main">
            <header className="lampa-head">
              <div className="lampa-head-title">{showHome ? 'Главная' : 'Поиск раздач'}</div>
              <div className="lampa-head-actions">
                <span className="lampa-head-caption">МЕДИАЦЕНТР</span>
              </div>
            </header>
            <div className="lampa-content">
              {showHome ? (
                <HomeView />
              ) : (
                <section className="search-view">
                  <div className="catalog-workspace">
                    <MediaInfoPanel query={query} searched={searched && !error} />
                    <section className="catalog-main">
                      <div className="catalog-toolbar">
                        <SearchForm query={query} loading={loading} onQueryChange={setQuery} onSubmit={handleSubmit} />
                        {searched && !error && <div className="catalog-toolbar-actions">
                          <div className="catalog-sort-control">
                            <Select value={filters.sortMode} onValueChange={(value) => updateFilter('sortMode', value as FilterState['sortMode'])}>
                              <SelectTrigger aria-label="Порядок результатов"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="seeders">По сидам</SelectItem>
                                <SelectItem value="size">По размеру</SelectItem>
                                <SelectItem value="quality">По качеству</SelectItem>
                              </SelectContent>
                            </Select>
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
                          <div className="results-heading"><h2>Раздачи</h2><span className="results-total">{filteredResults.length}</span></div>
                          {results.length === 0 ? <p className="empty-results">По этому запросу ничего не найдено.</p> : (
                            <div className="catalog-results"><div className="catalog-scroll"><TorrentList torrents={filteredResults} onPlay={handlePlayTorrent} /></div></div>
                          )}
                        </section>
                      )}
                      <FiltersPanel open={filtersOpen} options={filterOptions} filters={filters} onChange={updateFilter} onReset={() => setFilters(initialFilters)} onClose={() => setFiltersOpen(false)} />
                    </section>
                  </div>
                </section>
              )}
            </div>
          </section>
          <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DialogContent>
              <DialogHeader>
                <span className="text-[9px] font-bold tracking-[1.4px] text-[#c18a53]">AREV · НАСТРОЙКИ</span>
                <DialogTitle>Настройки</DialogTitle>
                <DialogDescription>Оформление приложения и адрес сервера поиска.</DialogDescription>
              </DialogHeader>
              <section className="ambient-settings" aria-labelledby="ambient-settings-title">
                <div className="ambient-settings-heading">
                  <h3 id="ambient-settings-title">Цвет фона</h3>
                  <p>Один общий цвет под всем интерфейсом. Стеклянные элементы остаются прозрачными.</p>
                </div>
                <div className="ambient-theme-grid">
                  {ambientThemes.map((theme) => (
                    <button
                      key={theme.id}
                      className={ambientTheme === theme.id ? 'ambient-theme-option is-selected' : 'ambient-theme-option'}
                      type="button"
                      onClick={() => setAmbientTheme(theme.id)}
                      aria-pressed={ambientTheme === theme.id}
                    >
                      <span className="ambient-theme-swatch" style={{ backgroundColor: theme.color }} />
                      <span>{theme.label}</span>
                    </button>
                  ))}
                </div>
              </section>
              <div className="ambient-settings-divider" />
              <div className="grid gap-2">
                <label className="text-[11px] font-semibold text-[#c9c6c2]" htmlFor="jacred-server-url">Адрес сервера JacRed</label>
                <input id="jacred-server-url" className="h-11 w-full rounded-lg border border-white/10 bg-white/[0.055] px-3 text-xs text-[#eeeae4] outline-none transition-colors placeholder:text-[#77767d] focus:border-[#d69a57]/60 focus:ring-2 focus:ring-[#d69a57]/15" type="url" value={jacRedUrl} onChange={(event) => setJacRedUrl(event.target.value)} placeholder="https://jac.red" spellCheck={false} />
              </div>
              <DialogFooter>
                <Button variant="secondary" onClick={() => void testJacRedServer()} disabled={settingsBusy || !jacRedUrl.trim()}>Проверить</Button>
                <Button onClick={() => void saveJacRedServer()} disabled={settingsBusy || !jacRedUrl.trim()}>Сохранить</Button>
              </DialogFooter>
              {settingsMessage && <p className="m-0 text-xs leading-relaxed text-[#e4b47e]" role="status">{settingsMessage}</p>}
              <p className="m-0 text-[10px] leading-relaxed text-[#85838b]">Если сервер перестанет отвечать, Arev покажет ошибку с его адресом. Здесь можно заменить адрес без обновления приложения.</p>
            </DialogContent>
          </Dialog>
        </div>
      )}
      {playerOpen && <PlayerView title={playingTitle} loading={playbackLoading} error={playbackError} onBack={() => void handlePlayerBack()} />}
    </main>
  )
}
