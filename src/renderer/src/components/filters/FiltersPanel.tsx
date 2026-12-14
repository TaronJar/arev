import { useEffect, useState } from 'react'
import type { FilterOptions, FilterState, SortMode } from '../../types/catalog'

interface FiltersPanelProps {
  open: boolean
  options: FilterOptions
  filters: FilterState
  onChange: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void
  onReset: () => void
  onClose: () => void
}

type CategoryKey = 'qualities' | 'voices' | 'videoTypes' | 'contentTypes' | 'trackers' | 'minimumSeeders' | 'sortMode'

function formatContentType(value: string): string {
  const normalized = value.trim().toLocaleLowerCase('ru')
  const labels: Record<string, string> = {
    movie: 'Фильм',
    movies: 'Фильмы',
    film: 'Фильм',
    films: 'Фильмы',
    tv: 'Сериал',
    series: 'Сериал',
    'tv series': 'Сериал',
    anime: 'Аниме',
    cartoon: 'Мультфильм',
    cartoons: 'Мультфильмы',
    animation: 'Мультфильм',
    documentary: 'Документальный фильм',
    documentaries: 'Документальные фильмы'
  }
  return labels[normalized] ?? value
}

export function FiltersPanel({ open, options, filters, onChange, onReset, onClose }: FiltersPanelProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(null)

  const activeCount = filters.qualities.length + filters.voices.length + filters.videoTypes.length +
    filters.contentTypes.length + filters.trackers.length + (Number(filters.minimumSeeders) > 0 ? 1 : 0)

  useEffect(() => {
    if (!open) setActiveCategory(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (activeCategory) setActiveCategory(null)
        else onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, activeCategory, onClose])

  function toggle<T extends string | number>(
    value: T,
    current: T[],
    key: 'qualities' | 'voices' | 'videoTypes' | 'contentTypes' | 'trackers'
  ) {
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    onChange(key, next as FilterState[typeof key])
  }

  if (!open) return null

  const categoryItems: { key: CategoryKey; title: string; description: string; icon: string; count: number; summary: string }[] = [
    { key: 'qualities', title: 'Качество', description: 'Разрешение видео', icon: 'HD', count: options.qualities.length, summary: filters.qualities.join(', ') },
    { key: 'voices', title: 'Озвучка', description: 'Язык и студия', icon: '♫', count: options.voices.length, summary: filters.voices.join(', ') },
    { key: 'videoTypes', title: 'Тип видео', description: 'Формат релиза', icon: '▤', count: options.videoTypes.length, summary: filters.videoTypes.join(', ') },
    { key: 'contentTypes', title: 'Тип контента', description: 'Категория раздачи', icon: '▣', count: options.contentTypes.length, summary: filters.contentTypes.map(formatContentType).join(', ') },
    { key: 'trackers', title: 'Трекеры', description: 'Источник раздачи', icon: '◎', count: options.trackers.length, summary: filters.trackers.join(', ') },
    { key: 'minimumSeeders', title: 'Минимум сидов', description: 'Отсеять малопопулярные раздачи', icon: '↑', count: 1, summary: Number(filters.minimumSeeders) > 0 ? filters.minimumSeeders : '' },
    { key: 'sortMode', title: 'Сортировка', description: 'Порядок результатов', icon: '⇅', count: 1, summary: filters.sortMode === 'seeders' ? 'Больше сидов' : filters.sortMode === 'size' ? 'Больший размер' : 'Выше качество' }
  ]
  const categories = categoryItems.filter((category) => category.key === 'minimumSeeders' || category.key === 'sortMode' || category.count > 0)

  const currentCategory = categories.find((category) => category.key === activeCategory)

  return (
    <div className="filter-drawer-layer">
      <button className="filter-drawer-backdrop" type="button" aria-label="Назад или закрыть фильтры" onClick={() => {
        if (activeCategory) setActiveCategory(null)
        else onClose()
      }} />
      <aside className="filter-drawer" role="dialog" aria-modal="true" aria-labelledby="filter-drawer-title">
        <header className="filter-drawer-header">
          <div className="filter-drawer-heading-content">
            <span className="filter-drawer-kicker">НАСТРОЙКИ КАТАЛОГА</span>
            <h2 id="filter-drawer-title">{currentCategory?.title ?? 'Фильтры'}</h2>
            <p>{currentCategory?.description ?? 'Выберите категорию для настройки'}</p>
          </div>
          <button className="filter-drawer-close" type="button" onClick={onClose} aria-label="Закрыть">×</button>
        </header>

        <div className="filter-drawer-content">
          {!activeCategory ? (
            <nav className="filter-category-list" aria-label="Категории фильтров">
              {categories.map((category) => (
                <button className="filter-category-row" type="button" key={category.key} onClick={() => setActiveCategory(category.key)}>
                  <span className="filter-tile-icon">{category.icon}</span>
                  <span className="filter-category-copy">
                    <strong>{category.title}</strong>
                    <small>{category.summary || category.description}</small>
                  </span>
                  <span className="filter-category-meta">
                    {category.key === 'minimumSeeders' || category.key === 'sortMode' ? '' : category.summary ? category.summary.split(',').length : ''}
                    <span aria-hidden="true">›</span>
                  </span>
                </button>
              ))}
            </nav>
          ) : (
            <div className="filter-category-detail">
              {activeCategory === 'qualities' && <div className="filter-chips">{options.qualities.map((value) =>
                <button type="button" className={filters.qualities.includes(value) ? 'filter-chip is-active' : 'filter-chip'} key={value} onClick={() => toggle(value, filters.qualities, 'qualities')}>{value}p</button>
              )}</div>}
              {activeCategory === 'voices' && <div className="filter-chips">{options.voices.map((value) =>
                <button type="button" className={filters.voices.includes(value) ? 'filter-chip is-active' : 'filter-chip'} key={value} onClick={() => toggle(value, filters.voices, 'voices')}>{value}</button>
              )}</div>}
              {activeCategory === 'videoTypes' && <div className="filter-chips">{options.videoTypes.map((value) =>
                <button type="button" className={filters.videoTypes.includes(value) ? 'filter-chip is-active' : 'filter-chip'} key={value} onClick={() => toggle(value, filters.videoTypes, 'videoTypes')}>{value}</button>
              )}</div>}
              {activeCategory === 'contentTypes' && <div className="filter-chips">{options.contentTypes.map((value) =>
                <button type="button" className={filters.contentTypes.includes(value) ? 'filter-chip is-active' : 'filter-chip'} key={value} onClick={() => toggle(value, filters.contentTypes, 'contentTypes')}>{formatContentType(value)}</button>
              )}</div>}
              {activeCategory === 'trackers' && <div className="filter-chips">{options.trackers.map((value) =>
                <button type="button" className={filters.trackers.includes(value) ? 'filter-chip is-active' : 'filter-chip'} key={value} onClick={() => toggle(value, filters.trackers, 'trackers')}>{value}</button>
              )}</div>}
              {activeCategory === 'minimumSeeders' && (
                <label className="filter-field-label">Минимальное количество сидов
                  <input className="seed-input" type="number" min="0" value={filters.minimumSeeders} onChange={(event) => onChange('minimumSeeders', event.target.value)} />
                </label>
              )}
              {activeCategory === 'sortMode' && (
                <label className="filter-field-label">Сортировать результаты
                  <select className="sort-select" value={filters.sortMode} onChange={(event) => onChange('sortMode', event.target.value as SortMode)}>
                    <option value="seeders">Сначала больше сидов</option>
                    <option value="size">Сначала больший размер</option>
                    <option value="quality">Сначала выше качество</option>
                  </select>
                </label>
              )}
            </div>
          )}
        </div>

        
      </aside>
    </div>
  )
}
