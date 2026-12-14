import type { JacRedMetadata, TorrentResult } from '../shared/jacred'

interface JacRedInfo {
  quality?: unknown
  videotype?: unknown
  voices?: unknown
  types?: unknown
  sizeName?: unknown
}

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
  info?: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : null
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asNumber(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) && number > 0 ? number : undefined
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((entry) => {
      if (typeof entry === 'string') return entry.trim()
      const record = asRecord(entry)
      if (!record) return ''
      return asString(record.name) || asString(record.title) || asString(record.value)
    })
    .filter(Boolean)
}

function parseMetadata(value: unknown): JacRedMetadata {
  const info = asRecord(value) as JacRedInfo | null
  if (!info) return { voices: [], contentTypes: [] }

  const quality = asNumber(info.quality)
  const videoType = asString(info.videotype)
  const sizeName = asString(info.sizeName)

  return {
    ...(quality !== undefined ? { quality } : {}),
    ...(videoType ? { videoType } : {}),
    voices: asStringList(info.voices),
    contentTypes: asStringList(info.types),
    ...(sizeName ? { sizeName } : {})
  }
}

export async function searchJacRed(query: string, configuredBaseUrl?: string): Promise<TorrentResult[]> {
  const normalizedQuery = query.trim()
  if (!normalizedQuery) return []

  const baseUrl = (configuredBaseUrl || process.env.AREV_JACRED_URL || 'https://jac.red').replace(/\/+$/, '')
  const endpoint = new URL('/api/v2.0/indexers/all/results', baseUrl)
  endpoint.searchParams.set('query', normalizedQuery)

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
  }
  const apiKey = process.env.AREV_JACRED_API_KEY?.trim()
  if (apiKey) headers['X-Api-Key'] = apiKey

  let response: Response
  try {
    response = await fetch(endpoint, {
      headers,
      signal: AbortSignal.timeout(20_000)
    })
  } catch (error) {
    const reason = error instanceof Error && error.name === 'TimeoutError'
      ? 'Превышено время ожидания.'
      : 'Не удалось установить соединение.'
    throw new Error(reason + ' Сервер JacRed: ' + baseUrl + '. Проверьте подключение или замените адрес в настройках источника.')
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('JacRed (' + baseUrl + ') отклонил запрос. Проверьте API-ключ AREV_JACRED_API_KEY или замените адрес источника в настройках.')
    }
    throw new Error('Сервер JacRed (' + baseUrl + ') вернул HTTP ' + response.status + '. Проверьте его доступность или замените адрес в настройках.')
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

      const title = asString(item.Title)
      if (!title) return null

      const detailsUrl = asString(item.Details)
      const metadata = parseMetadata(item.info)

      return {
        id: asString(item.Tracker) + '-' + index + '-' + title,
        title,
        tracker: asString(item.Tracker),
        category: asString(item.CategoryDesc),
        size: asNumber(item.Size) ?? 0,
        seeders: asNumber(item.Seeders) ?? 0,
        peers: asNumber(item.Peers) ?? 0,
        magnetUri: asString(item.MagnetUri),
        downloadUrl: asString(item.Link),
        infoUrl: asString(item.InfoUrl) || asString(item.Guid) || detailsUrl,
        metadata
      }
    })
    .filter((item): item is TorrentResult => item !== null)
}
