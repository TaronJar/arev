import type { FormEvent } from 'react'

interface SearchFormProps {
  query: string
  loading: boolean
  onQueryChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export function SearchForm({ query, loading, onQueryChange, onSubmit }: SearchFormProps) {
  return (
    <form className="search-form" onSubmit={onSubmit}>
      <div className="search-input-wrap">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4.2 4.2" />
        </svg>
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Название фильма или сериала"
          aria-label="Название фильма или сериала"
        />
        {query && <button className="clear-button" type="button" onClick={() => onQueryChange('')} aria-label="Очистить поиск">×</button>}
      </div>
      <button className="search-button" type="submit" disabled={!query.trim() || loading}>
        {loading ? 'Поиск…' : 'Найти'}
        {!loading && <span aria-hidden="true">↗</span>}
      </button>
    </form>
  )
}
