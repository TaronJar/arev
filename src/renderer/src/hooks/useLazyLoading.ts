import { useEffect, useRef, useState } from 'react'

export function useLazyLoading<T>(items: T[], pageSize = 20) {
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setVisibleCount(pageSize)
  }, [items, pageSize])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || visibleCount >= items.length) return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((current) => Math.min(current + pageSize, items.length))
      }
    }, { rootMargin: '500px 0px' })

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [items.length, pageSize, visibleCount])

  return {
    visibleItems: items.slice(0, visibleCount),
    hasMore: visibleCount < items.length,
    sentinelRef
  }
}
