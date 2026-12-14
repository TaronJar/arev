import type { FilterOptions, FilterState, TorrentResult } from '../types/catalog'

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ru'))
}

export function getFilterOptions(results: TorrentResult[]): FilterOptions {
  return {
    qualities: Array.from(new Set(results.map((item) => item.metadata.quality).filter((value): value is number => typeof value === 'number'))).sort((a, b) => a - b),
    voices: uniqueSorted(results.flatMap((item) => item.metadata.voices)),
    videoTypes: uniqueSorted(results.map((item) => item.metadata.videoType || '')),
    contentTypes: uniqueSorted(results.flatMap((item) => item.metadata.contentTypes)),
    trackers: uniqueSorted(results.flatMap((item) => item.tracker.split(',').map((value) => value.trim())))
  }
}

export function filterTorrents(results: TorrentResult[], filters: FilterState): TorrentResult[] {
  const minimum = Math.max(0, Number(filters.minimumSeeders) || 0)
  return results.filter((item) => {
    if (filters.qualities.length && !filters.qualities.includes(item.metadata.quality || 0)) return false
    if (filters.voices.length && !filters.voices.some((voice) => item.metadata.voices.includes(voice))) return false
    if (filters.videoTypes.length && !filters.videoTypes.includes(item.metadata.videoType || '')) return false
    if (filters.contentTypes.length && !filters.contentTypes.some((type) => item.metadata.contentTypes.includes(type))) return false
    if (filters.trackers.length && !filters.trackers.some((tracker) => item.tracker.split(',').map((value) => value.trim()).includes(tracker))) return false
    return item.seeders >= minimum
  }).sort((a, b) => {
    if (filters.sortMode === 'size') return b.size - a.size
    if (filters.sortMode === 'quality') return (b.metadata.quality || 0) - (a.metadata.quality || 0)
    return b.seeders - a.seeders
  })
}
