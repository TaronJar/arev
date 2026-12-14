import type { ReactNode } from 'react'

export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="filter-group">
      <h4>{title}</h4>
      <div className="filter-options">{children}</div>
    </section>
  )
}
