import type { TorrentResult } from '../../../shared/jacred'

export type SortMode = 'seeders' | 'size' | 'quality'

export interface FilterOptions {
  qualities: number[]
  voices: string[]
  videoTypes: string[]
  contentTypes: string[]
  trackers: string[]
}

export interface FilterState {
  qualities: number[]
  voices: string[]
  videoTypes: string[]
  contentTypes: string[]
  trackers: string[]
  minimumSeeders: string
  sortMode: SortMode
}

export type FilterUpdater = <K extends keyof FilterState>(key: K, value: FilterState[K]) => void

export type { TorrentResult }
