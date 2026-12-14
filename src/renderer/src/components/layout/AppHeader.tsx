import { Settings2 } from 'lucide-react'
import { Button } from '../ui/button'

interface AppHeaderProps {
  onOpenSettings: () => void
}

export function AppHeader({ onOpenSettings }: AppHeaderProps) {
  return (
    <header className="topbar">
      <a className="brand" href="#" aria-label="Arev home">arev<span>.</span></a>
      <Button className="settings-trigger" variant="ghost" size="icon" type="button" onClick={onOpenSettings} aria-label="Настройки источника" title="Настройки источника">
        <Settings2 />
      </Button>
    </header>
  )
}
