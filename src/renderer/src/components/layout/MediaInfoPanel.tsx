interface MediaInfoPanelProps {
  query: string
  searched: boolean
  resultCount: number
}

export function MediaInfoPanel({ query, searched, resultCount }: MediaInfoPanelProps) {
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
        <span className="media-info-kicker">{searched ? 'ПОИСК ЗАВЕРШЁН' : 'ВАША МЕДИАТЕКА'}</span>
        <h1>{query.trim() || 'Что будем смотреть?'}</h1>
        <p>{searched
          ? `Найдено раздач: ${resultCount}. Выберите подходящий релиз справа.`
          : 'Введите название фильма или сериала, чтобы найти доступные раздачи.'}</p>
      </div>

      <div className="media-info-foot">
        <span className={searched ? 'connection-indicator is-ready' : 'connection-indicator'} />
        {searched ? 'JacRed · результаты поиска' : 'Готов к поиску'}
      </div>
    </aside>
  )
}
