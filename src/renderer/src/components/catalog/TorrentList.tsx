import type { TorrentResult } from '../../types/catalog'
import { useLazyLoading } from '../../hooks/useLazyLoading'
import { TorrentCard } from './TorrentCard'

export function TorrentList({ torrents, onPlay }: { torrents: TorrentResult[]; onPlay: (torrent: TorrentResult) => void }) {
  const { visibleItems, hasMore, sentinelRef } = useLazyLoading(torrents)

  if (torrents.length === 0) return <p className="empty-results">Нет раздач с такими параметрами.</p>

  return (
    <section className="torrent-results">
      <div className="torrent-grid">
        {visibleItems.map((torrent) => <TorrentCard torrent={torrent} key={torrent.id} onPlay={onPlay} />)}
        {hasMore && <div className="lazy-sentinel" ref={sentinelRef} aria-hidden="true" />}
      </div>
    </section>
  )
}
