import type { TorrentResult } from '../../types/catalog'
import { Badge } from '../ui/badge'

function formatSize(bytes: number): string {
  if (!bytes) return ''
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
  let size = bytes
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit += 1
  }
  return size.toFixed(unit === 0 ? 0 : 1) + ' ' + units[unit]
}

export function TorrentCard({ torrent, onPlay }: { torrent: TorrentResult; onPlay: (torrent: TorrentResult) => void }) {
  return (
    <article className="torrent-card" key={torrent.id} role="button" tabIndex={0} aria-label={'Воспроизвести ' + torrent.title} onClick={() => onPlay(torrent)} onKeyDown={(event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onPlay(torrent) }
    }}>
      <h3>{torrent.title}</h3>
      <div className="torrent-badges">
        {typeof torrent.metadata.quality === 'number' && <Badge variant="quality">{torrent.metadata.quality}p</Badge>}
        {torrent.metadata.videoType && <Badge variant="secondary">{torrent.metadata.videoType}</Badge>}
        {torrent.metadata.voices.map((voice) => <Badge variant="voice" key={voice}>{voice}</Badge>)}
      </div>
      <div className="torrent-card-bottom">
        <div className="torrent-size">{torrent.metadata.sizeName || formatSize(torrent.size)}</div>
        <div className="torrent-stats">
          <span className="seeders" title="Сиды">↑ {torrent.seeders}</span>
          <span title="Пиры">↓ {torrent.peers}</span>
        </div>
      </div>
      <div className="torrent-sources">
        {torrent.tracker || 'Источник не указан'}
        {torrent.metadata.contentTypes.length > 0 && <span> · {torrent.metadata.contentTypes.join(', ')}</span>}
      </div>
    </article>
  )
}
