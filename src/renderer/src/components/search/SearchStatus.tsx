interface SearchStatusProps {
  loading: boolean
}

export function SearchStatus({ loading }: SearchStatusProps) {
  return (
    <div className="search-hint">
      <span className="status-dot" />
      {loading ? 'Ищем раздачи в JacRed…' : 'Поиск через JacRed'}
    </div>
  )
}
