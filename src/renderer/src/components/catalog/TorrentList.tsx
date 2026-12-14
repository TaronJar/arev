import type { TorrentResult } from '../../types/catalog'
import { useLazyLoading } from '../../hooks/useLazyLoading'
import { TorrentCard } from './TorrentCard'

export function TorrentList({ torrents }: { torrents: TorrentResult[] }) {
  const { visibleItems, hasMore, sentinelRef } = useLazyLoading(torrents)
  const progress = torrents.length === 0 ? 0 : Math.min(100, (visibleItems.length / torrents.length) * 100)

  if (torrents.length === 0) return <p className="empty-results">Нет раздач с такими параметрами.</p>

  return (
    <section className="torrent-results">
      <div className="torrent-results-meta">
        <span>Показано <strong>{visibleItems.length}</strong> из <strong>{torrents.length}</strong></span>
        <span>{hasMore ? 'Прокрутите вниз для загрузки' : 'Все результаты показаны'}</span>
      </div>
      <div className="torrent-progress" role="progressbar" aria-label="Отображённые результаты" aria-valuemin={0} aria-valuemax={torrents.length} aria-valuenow={visibleItems.length}>
        <div className="torrent-progress-value" style={{ width: `${progress}%` }} />
      </div>

      <div className="torrent-grid">
        {visibleItems.map((torrent) => <TorrentCard torrent={torrent} key={torrent.id} />)}
        {hasMore && <div className="lazy-sentinel" ref={sentinelRef} aria-hidden="true" />}
      </div>
    </section>
  )
}
