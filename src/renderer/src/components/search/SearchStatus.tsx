interface SearchStatusProps {
  loading: boolean
}

export function SearchStatus({ loading }: SearchStatusProps) {
  if (!loading) return null

  return (
    <div className="search-hint">
      <span className="status-dot" />
      Ищем раздачи…
    </div>
  )
}
