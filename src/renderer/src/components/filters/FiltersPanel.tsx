import { useEffect } from 'react'
import type { FilterOptions, FilterState, SortMode } from '../../types/catalog'

interface FiltersPanelProps {
  open: boolean
  options: FilterOptions
  filters: FilterState
  onChange: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void
  onReset: () => void
  onClose: () => void
}

export function FiltersPanel({ open, options, filters, onChange, onReset, onClose }: FiltersPanelProps) {
  const activeCount = filters.qualities.length + filters.voices.length + filters.videoTypes.length +
    filters.contentTypes.length + filters.trackers.length + (Number(filters.minimumSeeders) > 0 ? 1 : 0)

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  function toggle<T extends string | number>(
    value: T,
    current: T[],
    key: 'qualities' | 'voices' | 'videoTypes' | 'contentTypes' | 'trackers'
  ) {
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    onChange(key, next as FilterState[typeof key])
  }

  if (!open) return null

  return (
    <div className="filter-drawer-layer">
      <button className="filter-drawer-backdrop" type="button" aria-label="Закрыть фильтры" onClick={onClose} />
      <aside className="filter-drawer" role="dialog" aria-modal="true" aria-labelledby="filter-drawer-title">
        <header className="filter-drawer-header">
          <div>
            <span className="filter-drawer-kicker">НАСТРОЙКИ КАТАЛОГА</span>
            <h2 id="filter-drawer-title">Фильтры</h2>
            <p>Настройте выдачу по параметрам раздач</p>
          </div>
          <button className="filter-drawer-close" type="button" onClick={onClose} aria-label="Закрыть">×</button>
        </header>

        <div className="filter-drawer-content">
          <div className="filter-tiles">
            {options.qualities.length > 0 && <section className="filter-tile">
              <div className="filter-tile-heading"><span className="filter-tile-icon">HD</span><div><h3>Качество</h3><p>Разрешение видео</p></div></div>
              <div className="filter-chips">{options.qualities.map((quality) =>
                <button type="button" className={filters.qualities.includes(quality) ? 'filter-chip is-active' : 'filter-chip'} key={quality} onClick={() => toggle(quality, filters.qualities, 'qualities')}>{quality}p</button>
              )}</div>
            </section>}

            {options.voices.length > 0 && <section className="filter-tile">
              <div className="filter-tile-heading"><span className="filter-tile-icon">♫</span><div><h3>Озвучка</h3><p>Язык и студия</p></div></div>
              <div className="filter-chips">{options.voices.map((voice) =>
                <button type="button" className={filters.voices.includes(voice) ? 'filter-chip is-active' : 'filter-chip'} key={voice} onClick={() => toggle(voice, filters.voices, 'voices')}>{voice}</button>
              )}</div>
            </section>}

            {options.videoTypes.length > 0 && <section className="filter-tile">
              <div className="filter-tile-heading"><span className="filter-tile-icon">▤</span><div><h3>Тип видео</h3><p>Формат релиза</p></div></div>
              <div className="filter-chips">{options.videoTypes.map((type) =>
                <button type="button" className={filters.videoTypes.includes(type) ? 'filter-chip is-active' : 'filter-chip'} key={type} onClick={() => toggle(type, filters.videoTypes, 'videoTypes')}>{type}</button>
              )}</div>
            </section>}

            {options.contentTypes.length > 0 && <section className="filter-tile">
              <div className="filter-tile-heading"><span className="filter-tile-icon">▣</span><div><h3>Тип контента</h3><p>Категория раздачи</p></div></div>
              <div className="filter-chips">{options.contentTypes.map((type) =>
                <button type="button" className={filters.contentTypes.includes(type) ? 'filter-chip is-active' : 'filter-chip'} key={type} onClick={() => toggle(type, filters.contentTypes, 'contentTypes')}>{type}</button>
              )}</div>
            </section>}

            {options.trackers.length > 0 && <section className="filter-tile">
              <div className="filter-tile-heading"><span className="filter-tile-icon">◎</span><div><h3>Трекеры</h3><p>Источник раздачи</p></div></div>
              <div className="filter-chips">{options.trackers.map((tracker) =>
                <button type="button" className={filters.trackers.includes(tracker) ? 'filter-chip is-active' : 'filter-chip'} key={tracker} onClick={() => toggle(tracker, filters.trackers, 'trackers')}>{tracker}</button>
              )}</div>
            </section>}

            <section className="filter-tile filter-tile-compact">
              <div className="filter-tile-heading"><span className="filter-tile-icon">↑</span><div><h3>Минимум сидов</h3><p>Отсеять малопопулярные раздачи</p></div></div>
              <input className="seed-input" type="number" min="0" value={filters.minimumSeeders} onChange={(event) => onChange('minimumSeeders', event.target.value)} />
            </section>

            <section className="filter-tile filter-tile-compact">
              <div className="filter-tile-heading"><span className="filter-tile-icon">⇅</span><div><h3>Сортировка</h3><p>Порядок результатов</p></div></div>
              <select className="sort-select" value={filters.sortMode} onChange={(event) => onChange('sortMode', event.target.value as SortMode)}>
                <option value="seeders">Сначала больше сидов</option>
                <option value="size">Сначала больший размер</option>
                <option value="quality">Сначала выше качество</option>
              </select>
            </section>
          </div>
        </div>

        <footer className="filter-drawer-footer">
          <button className="filter-reset-button" type="button" onClick={onReset} disabled={activeCount === 0}>Сбросить</button>
          <button className="filter-apply-button" type="button" onClick={onClose}>Показать результаты{activeCount > 0 ? ` · ${activeCount}` : ''}</button>
        </footer>
      </aside>
    </div>
  )
}
