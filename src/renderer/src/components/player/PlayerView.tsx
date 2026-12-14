import { useEffect, useState } from 'react'

interface PlayerViewProps {
  title: string
  loading: boolean
  error: string
  onBack: () => void
}

export function PlayerView({ title, loading, error, onBack }: PlayerViewProps) {
  const [status, setStatus] = useState('Ожидаем видеопоток…')

  useEffect(() => window.arev.onPlayerEvent((event) => {
    if (event.type === 'start-file') setStatus('Открываем поток…')
    if (event.type === 'file-loaded') setStatus('Файл загружен')
    if (event.type === 'playback-restart') setStatus('Воспроизведение')
    if (event.type === 'end-file') {
      setStatus(event.reason === 'eof' ? 'Воспроизведение завершено' : event.reason === 'error' ? 'Ошибка воспроизведения' : 'Воспроизведение остановлено')
    }
  }), [])

  return (
    <section className="player-view">
      <header className="player-header">
        <button className="player-back" type="button" onClick={onBack}>
          <span aria-hidden="true">‹</span>
          Назад к раздачам
        </button>
        <div className="player-title" title={title}>{title}</div>
      </header>
      <div className="player-stage">
        <canvas id="mpv-canvas" aria-label="Видео" />
        {(loading || error) && <div className={error ? 'player-overlay player-error' : 'player-overlay'}>{error || 'Подключаем раздачу к TorrServer…'}</div>}
      </div>
      <div className="player-footer">
        <span className={error ? 'player-status is-error' : 'player-status'}>{error || (loading ? 'Получаем метаданные торрента…' : status)}</span>
      </div>
    </section>
  )
}
