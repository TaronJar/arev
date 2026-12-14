import type { FilterOptions, FilterState, SortMode } from '../../types/catalog'
import { FilterGroup } from './FilterGroup'

interface FiltersPanelProps {
  options: FilterOptions
  filters: FilterState
  onChange: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void
  onReset: () => void
}

export function FiltersPanel({ options, filters, onChange, onReset }: FiltersPanelProps) {
  const hasFilters = filters.qualities.length + filters.voices.length + filters.videoTypes.length + filters.contentTypes.length + filters.trackers.length > 0 || Number(filters.minimumSeeders) > 0

  function toggle<T extends string | number>(value: T, current: T[], key: 'qualities' | 'voices' | 'videoTypes' | 'contentTypes' | 'trackers') {
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    onChange(key, next as FilterState[typeof key])
  }

  return (
    <aside className="filters-panel">
      <div className="filters-title">
        <h3>Фильтры</h3>
        {hasFilters && <button type="button" className="reset-filters" onClick={onReset}>Сбросить</button>}
      </div>

      {options.qualities.length > 0 && <FilterGroup title="Качество">
        {options.qualities.map((quality) => <label className="filter-option" key={quality}>
          <input type="checkbox" checked={filters.qualities.includes(quality)} onChange={() => toggle(quality, filters.qualities, 'qualities')} />
          <span>{quality}p</span>
        </label>)}
      </FilterGroup>}

      {options.voices.length > 0 && <FilterGroup title="Озвучка">
        {options.voices.map((voice) => <label className="filter-option" key={voice}>
          <input type="checkbox" checked={filters.voices.includes(voice)} onChange={() => toggle(voice, filters.voices, 'voices')} />
          <span>{voice}</span>
        </label>)}
      </FilterGroup>}

      {options.videoTypes.length > 0 && <FilterGroup title="Тип видео">
        {options.videoTypes.map((type) => <label className="filter-option" key={type}>
          <input type="checkbox" checked={filters.videoTypes.includes(type)} onChange={() => toggle(type, filters.videoTypes, 'videoTypes')} />
          <span>{type}</span>
        </label>)}
      </FilterGroup>}

      {options.contentTypes.length > 0 && <FilterGroup title="Тип контента">
        {options.contentTypes.map((type) => <label className="filter-option" key={type}>
          <input type="checkbox" checked={filters.contentTypes.includes(type)} onChange={() => toggle(type, filters.contentTypes, 'contentTypes')} />
          <span>{type}</span>
        </label>)}
      </FilterGroup>}

      {options.trackers.length > 0 && <FilterGroup title="Трекер">
        {options.trackers.map((tracker) => <label className="filter-option" key={tracker}>
          <input type="checkbox" checked={filters.trackers.includes(tracker)} onChange={() => toggle(tracker, filters.trackers, 'trackers')} />
          <span>{tracker}</span>
        </label>)}
      </FilterGroup>}

      <FilterGroup title="Минимум сидов">
        <input className="seed-input" type="number" min="0" value={filters.minimumSeeders} onChange={(event) => onChange('minimumSeeders', event.target.value)} />
      </FilterGroup>
      <FilterGroup title="Сортировка">
        <select className="sort-select" value={filters.sortMode} onChange={(event) => onChange('sortMode', event.target.value as SortMode)}>
          <option value="seeders">Сначала больше сидов</option>
          <option value="size">Сначала больший размер</option>
          <option value="quality">Сначала выше качество</option>
        </select>
      </FilterGroup>
    </aside>
  )
}
