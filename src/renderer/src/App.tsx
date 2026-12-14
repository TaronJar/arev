import { useState, type FormEvent } from 'react'

export default function App() {
  const [query, setQuery] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Arev home">arev<span>.</span></a>
        <span className="topbar-caption">DESKTOP</span>
      </header>

      <section className="search-view">
        <div className="intro">
          <span className="eyebrow">YOUR PERSONAL STREAMING SPACE</span>
          <h1>Что будем<br /><span>смотреть?</span></h1>
          <p>Найди фильм или сериал. Выбери раздачу. Смотри.</p>
        </div>

        <form className="search-form" onSubmit={handleSubmit}>
          <div className="search-input-wrap">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.2 4.2" />
            </svg>
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Название фильма или сериала"
              aria-label="Название фильма или сериала"
            />
            {query && (
              <button
                className="clear-button"
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
              >
                ×
              </button>
            )}
          </div>
          <button className="search-button" type="submit" disabled={!query.trim()}>
            Найти
            <span aria-hidden="true">↗</span>
          </button>
        </form>

        <div className="search-hint">
          <span className="status-dot" />
          Поиск по торрент-источникам появится на следующем этапе
        </div>

        <canvas id="mpv-canvas" className="video-canvas" hidden />
      </section>

      <footer className="footer">
        <span>AREV <span className="footer-muted">·</span> 0.1.0</span>
        <span className="footer-muted">MADE FOR MOVIE NIGHTS</span>
      </footer>
    </main>
  )
}
