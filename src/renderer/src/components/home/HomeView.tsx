import { Settings2 } from 'lucide-react'

interface HomeViewProps {
  onOpenSettings: () => void
}

export function HomeView({ onOpenSettings }: HomeViewProps) {
  return (
    <section className="home-screen">
      <header className="home-topbar">
        <a className="home-brand" href="#" aria-label="Arev, главная">AREV<span>.</span></a>
        <button
          className="home-settings"
          type="button"
          onClick={onOpenSettings}
          aria-label="Настройки источника"
          title="Настройки источника"
        >
          <Settings2 size={19} />
        </button>
      </header>
      <main className="home-canvas" aria-label="Главная страница Arev" />
    </section>
  )
}
