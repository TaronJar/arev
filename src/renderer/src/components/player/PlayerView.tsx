import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { PlayerStats } from './PlayerStats'
import type { PlayerStatsSnapshot } from '../../env'

interface PlayerViewProps { title: string; loading: boolean; error: string; onBack: () => void }

type IconName = 'back' | 'play' | 'pause' | 'rewind' | 'forward' | 'volume' | 'mute' | 'settings' | 'fullscreen' | 'fullscreen-exit'

function PlayerIcon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const paths: Record<IconName, ReactNode> = {
    back: <><path d="m15 18-6-6 6-6" /><path d="M20 12H9" /></>,
    play: <path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />,
    pause: <><path d="M8 5v14" /><path d="M16 5v14" /></>,
    rewind: <><path d="M3 11a9 9 0 1 1 2.7 6.4" /><path d="M3 4v7h7" /><path d="m13 9-2 1.5V9l2-1.5z" /><path d="M16 9v6" /></>,
    forward: <><path d="M21 11a9 9 0 1 0-2.7 6.4" /><path d="M21 4v7h-7" /><path d="m8 9-2 1.5V9l2-1.5z" /><path d="M11 9v6" /></>,
    volume: <><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15 9a5 5 0 0 1 0 6" /><path d="M18 6a9 9 0 0 1 0 12" /></>,
    mute: <><path d="M11 5 6 9H3v6h3l5 4z" /><path d="m16 9 5 6" /><path d="m21 9-5 6" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.1 1.9-1.8 1.8-1.9-1.1-.2.1-2.1.9-.5 2.2h-2.6l-.5-2.2-2.1-.9-.2-.1-1.9 1.1-1.8-1.8 1.1-1.9-.1-.2-.9-2.1L3 12.3V9.7l2.2-.5.9-2.1.1-.2-1.1-1.9 1.8-1.8 1.9 1.1.2-.1 2.1-.9.5-2.2h2.6l.5 2.2 2.1.9.2.1 1.9-1.1 1.8 1.8-1.1 1.9.1.2.9 2.1 2.2.5v2.6l-2.2.5z" transform="translate(0 1) scale(.92)" /></>,
    fullscreen: <><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M16 3h3a2 2 0 0 1 2 2v3" /><path d="M21 16v3a2 2 0 0 1-2 2h-3" /><path d="M3 16v3a2 2 0 0 0 2 2h3" /></>,
    'fullscreen-exit': <><path d="M8 3v5H3" /><path d="M16 3v5h5" /><path d="M3 16h5v5" /><path d="M21 16h-5v5" /></>
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>{paths[name]}</svg>
}

const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) return '00:00'
  const n = Math.floor(value), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') : m + ':' + String(s).padStart(2, '0')
}

export function PlayerView({ title, loading, error, onBack }: PlayerViewProps) {
  const [time, setTime] = useState(0), [duration, setDuration] = useState(0)
  const [paused, setPaused] = useState(false), [volume, setVolume] = useState(100), [muted, setMuted] = useState(false)
  const [buffering, setBuffering] = useState(false), [buffer, setBuffer] = useState(0)
  const [width, setWidth] = useState(0), [height, setHeight] = useState(0)
  const [status, setStatus] = useState('Подключение к потоку')
  const [visible, setVisible] = useState(true), [settings, setSettings] = useState(false)
  const [speed, setSpeed] = useState(1), [fullscreen, setFullscreen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false), [stats, setStats] = useState<PlayerStatsSnapshot | null>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stage = useRef<HTMLDivElement>(null)

  const reveal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    setVisible(true)
    if (!paused && !loading && !error) timer.current = setTimeout(() => { setVisible(false); setSettings(false) }, 2600)
  }, [paused, loading, error])

  useEffect(() => {
    const off = window.arev.onPlayerEvent((e) => {
      if (e.type === 'start-file') { setTime(0); setDuration(0); setWidth(0); setHeight(0); setStatus('Открываем поток…') }
      if (e.type === 'file-loaded') setStatus('Файл загружен')
      if (e.type === 'playback-restart') { setStatus('Воспроизведение'); setPaused(false) }
      if (e.type === 'end-file') setStatus(e.reason === 'eof' ? 'Воспроизведение завершено' : 'Воспроизведение остановлено')
      if (e.type === 'property-change') {
        const v = e.value
        if (e.name === 'time-pos' && typeof v === 'number') setTime(v)
        if (e.name === 'duration' && typeof v === 'number') setDuration(v)
        if (e.name === 'pause') setPaused(Boolean(v))
        if (e.name === 'volume' && typeof v === 'number') setVolume(v)
        if (e.name === 'mute') setMuted(Boolean(v))
        if (e.name === 'paused-for-cache') setBuffering(Boolean(v))
        if (e.name === 'cache-buffering-state' && typeof v === 'number') setBuffer(Math.max(0, Math.min(100, v)))
        if (e.name === 'video-params/w' && typeof v === 'number') setWidth(v)
        if (e.name === 'video-params/h' && typeof v === 'number') setHeight(v)
      }
    })
    return () => { off(); if (timer.current) clearTimeout(timer.current) }
  }, [])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    let raf = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
        window.arev.resizePlayerSurface(Math.max(2, Math.round(r.width * dpr)), Math.max(2, Math.round(r.height * dpr)))
      })
    })
    observer.observe(el)
    return () => { observer.disconnect(); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => { reveal(); return () => { if (timer.current) clearTimeout(timer.current) } }, [reveal])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'j') { e.preventDefault(); setStatsOpen(v => !v); reveal(); return }
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.code === 'Space' || e.key.toLowerCase() === 'k') { e.preventDefault(); void window.arev.togglePlayerPause() }
      else if (e.key === 'ArrowLeft') void window.arev.seekPlayer(Math.max(0, time - 10))
      else if (e.key === 'ArrowRight') void window.arev.seekPlayer(Math.min(duration || time + 10, time + 10))
      else if (e.key.toLowerCase() === 'm') void window.arev.togglePlayerMute()
      else if (e.key.toLowerCase() === 'f') void window.arev.togglePlayerFullscreen()
      reveal()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [time, duration, reveal])
  useEffect(() => {
    if (!statsOpen) return
    let active = true
    const refresh = async () => {
      setStatsLoading(true)
      try {
        const next = await window.arev.getPlayerStats()
        if (active) setStats(next)
      } catch {
        // Retain the last successful snapshot if a poll fails.
      } finally {
        if (active) setStatsLoading(false)
      }
    }
    void refresh()
    const interval = window.setInterval(() => void refresh(), 1000)
    return () => { active = false; window.clearInterval(interval) }
  }, [statsOpen])

  useEffect(() => {
    const change = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])

  const seek = (v: number) => { setTime(v); void window.arev.seekPlayer(v) }
  const pct = duration > 0 ? Math.min(100, time / duration * 100) : 0
  const resolution = width && height
    ? (height >= 2160 ? '4K UHD' : height >= 1440 ? 'QHD' : height >= 1080 ? 'Full HD' : height >= 720 ? 'HD' : 'SD') + ' · ' + width + '×' + height
    : 'Определяем разрешение…'

  return <section className={'player-view ' + (visible ? 'controls-visible' : 'controls-hidden')} onMouseMove={reveal} onMouseLeave={() => { if (!paused && !loading && !error) setVisible(false) }}>
    <div className="player-stage" ref={stage} onDoubleClick={(event) => { if ((event.target as HTMLElement).tagName === 'CANVAS') void window.arev.togglePlayerFullscreen() }}>
      <canvas id="mpv-canvas" aria-label="Видео" />
      {(loading || error) && <div className={'player-message ' + (error ? 'player-error' : '')}>{error || 'Подключаем раздачу к TorrServer…'}</div>}
      <div className="player-top-overlay">
        <button className="player-back" onClick={onBack} title="Назад к раздачам" aria-label="Назад"><PlayerIcon name="back" size={21} /></button>
        <div className="player-heading"><strong>{title}</strong><span>{resolution}</span></div>
        <div className={'player-buffer ' + (buffering ? 'is-buffering' : '')}><i />{buffering ? 'Буферизация · ' + Math.round(buffer) + '%' : status}</div>
      </div>
      {statsOpen && <PlayerStats stats={stats} loading={statsLoading} onClose={() => setStatsOpen(false)} />}
      <div className="player-bottom-overlay">
        <div className="player-timeline">
          <span>{formatTime(time)}</span>
          <input type="range" min="0" max={Math.max(duration, 1)} step="0.1" value={Math.min(time, duration || time)} onChange={e => seek(Number(e.target.value))} style={{ background: 'linear-gradient(to right, #dfa15e ' + pct + '%, rgba(255,255,255,.3) ' + pct + '%)' }} aria-label="Позиция воспроизведения" />
          <span>{formatTime(duration)}</span>
        </div>
        <div className="player-controls">
          <div className="player-control-group">
            <button className="player-primary-control" onClick={() => void window.arev.togglePlayerPause()} title="Пауза / воспроизведение (Пробел)" aria-label={paused ? 'Воспроизвести' : 'Пауза'}><PlayerIcon name={paused ? 'play' : 'pause'} size={21} /></button>
            <button onClick={() => void window.arev.seekPlayer(Math.max(0, time - 10))} title="Назад на 10 секунд" aria-label="Назад на 10 секунд"><PlayerIcon name="rewind" /><small>10</small></button>
            <button onClick={() => void window.arev.seekPlayer(Math.min(duration || time + 10, time + 10))} title="Вперёд на 10 секунд" aria-label="Вперёд на 10 секунд"><PlayerIcon name="forward" /><small>10</small></button>
            <button onClick={() => void window.arev.togglePlayerMute()} title="Звук" aria-label={muted ? 'Включить звук' : 'Выключить звук'}><PlayerIcon name={muted ? 'mute' : 'volume'} /></button>
            <input className="player-volume" type="range" min="0" max="100" value={muted ? 0 : volume} onChange={e => void window.arev.setPlayerVolume(Number(e.target.value))} aria-label="Громкость" />
          </div>
          <div className="player-control-group">
            <div className="player-settings">
              <button onClick={() => setSettings(v => !v)} title="Настройки" aria-label="Настройки"><PlayerIcon name="settings" /></button>
              {settings && <div className="player-settings-menu"><span>Скорость воспроизведения</span>{[0.5, 0.75, 1, 1.25, 1.5, 2].map(v => <button key={v} className={speed === v ? 'selected' : ''} onClick={() => { setSpeed(v); void window.arev.setPlayerSpeed(v); setSettings(false) }}>{v}×</button>)}</div>}
            </div>
            <button onClick={async () => { const r = await window.arev.togglePlayerFullscreen(); setFullscreen(r.fullscreen) }} title={fullscreen ? 'Выйти из полного экрана (F)' : 'Полный экран (F)'} aria-label={fullscreen ? 'Выйти из полного экрана' : 'Полный экран'}><PlayerIcon name={fullscreen ? 'fullscreen-exit' : 'fullscreen'} size={21} /></button>
          </div>
        </div>
      </div>
    </div>
  </section>
}
