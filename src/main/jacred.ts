import type { TorrentResult } from '../shared/jacred'

interface JacRedItem {
  Title?: unknown
  Tracker?: unknown
  CategoryDesc?: unknown
  Size?: unknown
  Seeders?: unknown
  Peers?: unknown
  MagnetUri?: unknown
  Details?: unknown
  Link?: unknown
  InfoUrl?: unknown
  Guid?: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : null
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asNumber(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : 0
}

export async function searchJacRed(query: string): Promise<TorrentResult[]> {
  const normalizedQuery = query.trim()
  if (!normalizedQuery) return []

  const baseUrl = (process.env.AREV_JACRED_URL || 'https://jacred.su').replace(/\\/+$/, '')
  const endpoint = new URL('/api/v2.0/indexers/all/results', baseUrl)
  endpoint.searchParams.set('query', normalizedQuery)

  const headers: Record<string, string> = {
    Accept: 'application/json',
    // JacRed's edge closes connections from Node's default Undici user agent.
    // Use a normal browser UA; no TLS verification is disabled.
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
  }
  const apiKey = process.env.AREV_JACRED_API_KEY?.trim()
  if (apiKey) headers['X-Api-Key'] = apiKey

  const response = await fetch(endpoint, {
    headers,
    signal: AbortSignal.timeout(20_000)
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('JacRed отклонил запрос. Проверьте API-ключ AREV_JACRED_API_KEY.')
    }
    throw new Error(`JacRed вернул HTTP ${response.status}.`)
  }

  const payload: unknown = await response.json()
  const data = asRecord(payload)
  const items = data && Array.isArray(data.Results) ? data.Results : null

  if (!items) {
    throw new Error('JacRed вернул ответ в неизвестном формате.')
  }

  return items
    .map((value, index): TorrentResult | null => {
      const item = asRecord(value) as JacRedItem | null
      if (!item) return null

      const title = asString(item.Title).trim()
      if (!title) return null

      const magnetUri = asString(item.MagnetUri)
      const detailsUrl = asString(item.Details)
      const downloadUrl = asString(item.Link)
      const infoUrl = asString(item.InfoUrl) || asString(item.Guid) || detailsUrl

      return {
        id: `${asString(item.Tracker)}-${index}-${title}`,
        title,
        tracker: asString(item.Tracker),
        category: asString(item.CategoryDesc),
        size: asNumber(item.Size),
        seeders: asNumber(item.Seeders),
        peers: asNumber(item.Peers),
        magnetUri,
        downloadUrl,
        infoUrl
      }
    })
    .filter((item): item is TorrentResult => item !== null)
}
