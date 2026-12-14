interface MediaInfoPanelProps {
  query: string
  searched: boolean
}

export function MediaInfoPanel({ query, searched }: MediaInfoPanelProps) {
  return (
    <aside className="media-info-panel">
      <div className="media-artwork" aria-hidden="true">
        <div className="media-artwork-glow" />
        <svg viewBox="0 0 64 64" role="presentation">
          <rect x="10" y="8" width="44" height="48" rx="5" />
          <path d="M23 8v48M41 8v48M10 22h13M10 42h13M41 22h13M41 42h13" />
          <path d="m29 25 12 7-12 7z" />
        </svg>
        <span>AREV</span>
      </div>

      <div className="media-info-copy">
        <h1>{query.trim() || 'Что будем смотреть?'}</h1>
        {!searched && <p>Введите название фильма или сериала, чтобы найти доступные раздачи.</p>}
      </div>

      <div className="media-info-foot">
        <span className={searched ? 'connection-indicator is-ready' : 'connection-indicator'} />
        {searched ? 'Результаты поиска' : 'Готов к поиску'}
      </div>
    </aside>
  )
}
