import { useMemo, type ReactNode } from 'react'
import type { PlayerStatsSnapshot } from '../../env'

interface PlayerStatsProps {
  stats: PlayerStatsSnapshot | null
  loading: boolean
  onClose: () => void
}

function formatValue(input: unknown): string {
  if (input === null || input === undefined || input === '') return '—'
  if (typeof input === 'boolean') return input ? 'Да' : 'Нет'
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return '—'
    return String(Math.round(input * 100) / 100)
  }
  return String(input)
}

function Row({ label, data }: { label: string; data: unknown }) {
  return <div className="stats-row"><span>{label}</span><strong>{formatValue(data)}</strong></div>
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="stats-section"><h3>{title}</h3>{children}</section>
}

export function PlayerStats({ stats, loading, onClose }: PlayerStatsProps) {
  const text = useMemo(() => stats ? JSON.stringify(stats, null, 2) : '', [stats])
  const copy = async () => {
    if (!text) return
    try { await navigator.clipboard.writeText(text) } catch { /* Clipboard may be unavailable. */ }
  }

  return <div className="player-stats-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <aside className="player-stats" role="dialog" aria-label="Статистика воспроизведения">
      <header className="player-stats-header">
        <div><span className="stats-eyebrow">AREV DIAGNOSTICS</span><h2>Статистика для сисадминов</h2></div>
        <div className="stats-actions"><button onClick={() => void copy()} disabled={!text}>Копировать</button><button className="stats-close" onClick={onClose} aria-label="Закрыть">×</button></div>
      </header>
      <div className="player-stats-content">
        {loading && <div className="stats-refreshing">Обновление показателей…</div>}
        <Section title="ВИДЕО">
          <Row label="Кодек" data={stats?.video.codec}/>
          <Row label="Аппаратный декодер" data={stats?.video.decoder}/>
          <Row label="Разрешение источника" data={stats?.video.width && stats?.video.height ? formatValue(stats.video.width) + ' × ' + formatValue(stats.video.height) : null}/>
          <Row label="Частота кадров" data={stats?.video.fps}/>
          <Row label="Битрейт видео" data={stats?.video.bitrate}/>
          <Row label="Pixel format" data={stats?.video.pixelFormat}/>
          <Row label="Цветовые примарии" data={stats?.video.primaries}/>
          <Row label="Transfer / Gamma" data={stats?.video.transfer}/>
          <Row label="Color matrix" data={stats?.video.matrix}/>
        </Section>
        <Section title="АУДИО">
          <Row label="Кодек" data={stats?.audio.codec}/>
          <Row label="Частота дискретизации" data={stats?.audio.sampleRate}/>
          <Row label="Каналы" data={stats?.audio.channels}/>
        </Section>
        <Section title="БУФЕР И КАДРЫ">
          <Row label="Длительность кэша" data={stats?.cache.duration}/>
          <Row label="Скорость чтения" data={stats?.cache.speed}/>
          <Row label="Заполнение буфера" data={stats?.cache.buffering}/>
          <Row label="Пауза из-за кэша" data={stats?.cache.paused}/>
          <Row label="Dropped frames" data={stats?.frames.dropped}/>
          <Row label="Decoder dropped" data={stats?.frames.decoderDropped}/>
          <Row label="Output dropped" data={stats?.frames.outputDropped}/>
        </Section>
        <Section title="ГРАФИКА И ВЫВОД">
          <Row label="Render backend" data={stats?.render?.backend}/>
          <Row label="GPU adapter" data={stats?.render?.adapter}/>
          <Row label="Shared texture" data={stats?.render?.sharedTexture}/>
          <Row label="HDR render support" data={stats?.render?.hdrSupported}/>
          <Row label="mpv initialized" data={stats?.render?.initialized}/>
        </Section>
        <Section title="TORRSERVER">
          <Row label="Локальный сервер" data={stats?.torrServer.connected ? 'Подключён' : 'Нет соединения'}/>
          <Row label="HTTP status" data={stats?.torrServer.status}/>
        </Section>
        <p className="stats-footnote">Данные читаются из mpv и локального TorrServer. Загрузка GPU/CPU всей системы не подменяется приблизительными числами: текущий API их не предоставляет.</p>
      </div>
      <footer className="player-stats-footer"><span>Обновление: 1 секунда</span><span>Ctrl + J · закрыть</span></footer>
    </aside>
  </div>
}
