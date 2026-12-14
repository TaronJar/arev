import type { FormEvent } from 'react'
import { ArrowUpRight, Search, X } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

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
        <Search aria-hidden="true" />
        <Input
          autoFocus
          className="search-field focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Название фильма или сериала"
          aria-label="Название фильма или сериала"
        />
        {query && (
          <Button className="clear-button size-7" variant="ghost" size="icon" type="button" onClick={() => onQueryChange('')} aria-label="Очистить поиск">
            <X />
          </Button>
        )}
      </div>
      <Button className="search-button h-auto" variant="secondary" type="submit" disabled={!query.trim() || loading}>
        {loading ? 'Поиск…' : 'Найти'}
        {!loading && <ArrowUpRight aria-hidden="true" />}
      </Button>
    </form>
  )
}
