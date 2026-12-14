import type { FormEvent } from 'react'
import { Clapperboard, Settings2, Sparkles } from 'lucide-react'
import { SearchForm } from '../search/SearchForm'

interface HomeViewProps {
  query: string
  loading: boolean
  error: string
  onQueryChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onOpenSettings: () => void
}

export function HomeView({ query, loading, error, onQueryChange, onSubmit, onOpenSettings }: HomeViewProps) {
  return (
    <section className="home-screen">
      <header className="home-topbar">
        <a className="home-brand" href="#" aria-label="Arev, главная">AREV<span>.</span></a>
        <div className="home-topbar__right">
          <span className="home-topbar__status"><i /> WINDOWS DESKTOP</span>
          <button className="home-settings" type="button" onClick={onOpenSettings} aria-label="Настройки источника" title="Настройки источника">
            <Settings2 size={19} />
          </button>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero__backdrop" aria-hidden="true">
          <div className="home-hero__orb home-hero__orb--one" />
          <div className="home-hero__orb home-hero__orb--two" />
          <div className="home-hero__light" />
          <div className="home-hero__frame"><Clapperboard /></div>
        </div>
        <div className="home-hero__content">
          <div className="home-kicker"><Sparkles size={14} /> ТВОЯ КОЛЛЕКЦИЯ КИНО НАЧИНАЕТСЯ ЗДЕСЬ</div>
          <h1>Что будем<br /><span>смотреть?</span></h1>
          <p className="home-hero__description">
            Найди фильм или сериал. Arev соберёт доступные раздачи, покажет качество и озвучку, а затем запустит просмотр.
          </p>
          <div className="home-hero__search">
            <SearchForm query={query} loading={loading} onQueryChange={onQueryChange} onSubmit={onSubmit} />
          </div>
          {error && <div className="home-search-error" role="alert">{error}</div>}
          <div className="home-capabilities">
            <span><i /> JacRed</span>
            <span><i /> TorrServer</span>
            <span><i /> mpv Player</span>
          </div>
        </div>
        <div className="home-hero__index" aria-hidden="true"><span>01</span><i /> DISCOVER</div>
      </section>

      <section className="home-bottom">
        <div className="home-bottom__intro">
          <span className="home-section-label">AREV EXPERIENCE</span>
          <h2>От поиска до просмотра. В одном месте.</h2>
        </div>
        <div className="home-feature-grid">
          <article className="home-feature">
            <span className="home-feature__number">01</span>
            <strong>Найди</strong>
            <p>Поиск фильмов и сериалов по торрент-источникам.</p>
          </article>
          <article className="home-feature">
            <span className="home-feature__number">02</span>
            <strong>Выбери</strong>
            <p>Сравни качество, озвучку, размер и количество сидов.</p>
          </article>
          <article className="home-feature">
            <span className="home-feature__number">03</span>
            <strong>Смотри</strong>
            <p>Запускай потоковое воспроизведение прямо в Arev.</p>
          </article>
        </div>
      </section>
    </section>
  )
}
