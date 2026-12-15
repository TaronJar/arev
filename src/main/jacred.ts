import type { JacRedMetadata, TorrentResult } from '../shared/jacred'

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null
}
function str(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  return ''
}
function num(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : 0
  const raw = str(value).replace(/,/g, '.')
  const parsed = Number(raw)
  if (Number.isFinite(parsed) && parsed > 0) return parsed
  const match = raw.match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i)
  if (!match) return 0
  const units: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }
  return Number(match[1]) * units[match[2].toUpperCase()]
}
function list(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((entry) => {
    const obj = record(entry)
    return typeof entry === 'string' ? entry.trim() : obj ? str(obj.name || obj.title || obj.value) : ''
  }).filter(Boolean)
  if (typeof value === 'string') return value.split(/[,;|]/).map((entry) => entry.trim()).filter(Boolean)
  return []
}
function decodeXml(value: string): string {
  return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
}
function xmlTag(source: string, name: string): string {
  const match = source.match(new RegExp('<(?:\\w+:)?' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?' + name + '>', 'i'))
  return match ? decodeXml(match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim()) : ''
}
function parseInfo(value: unknown, title: string): JacRedMetadata {
  let parsedValue = value
  if (typeof value === 'string') { try { parsedValue = JSON.parse(value) } catch { /* metadata may be plain text */ } }
  const info = record(parsedValue) || {}
  const raw = [title, str(info.videotype), str(info.quality)].join(' ')
  const rawResolution = raw.match(/2160p|4k|1080p|720p|480p/i)?.[0]?.toLowerCase()
  const resolution = rawResolution === '4k' ? '2160p' : rawResolution
  const voices = [...list(info.voices)]
  if (!voices.length) {
    const found = title.match(/(?:озвучк[аи]|voice|dubbing|dub|многоголос|двухголос|профессиональн\w*|любительск\w*)[^|,;]*/ig) || []
    voices.push(...found.map((entry) => entry.trim()))
    const studios = ['LostFilm', 'NewStudio', 'HDrezka', 'Кубик в Кубе', 'TVShows', 'Jaskier', 'AlexFilm', 'BaibaKo', 'ColdFilm', 'AniLibria', 'AniDUB', 'AniStar', 'DreamRecords', 'Red Head Sound']
    voices.push(...studios.filter((studio) => title.toLowerCase().includes(studio.toLowerCase())))
  }
  const flags = [str(info.videotype), title].join(' ').toUpperCase()
  return {
    ...(num(info.quality) ? { quality: num(info.quality) } : {}),
    ...(str(info.videotype) ? { videoType: str(info.videotype) } : {}),
    voices: [...new Set(voices)],
    contentTypes: list(info.types),
    ...(str(info.sizeName) ? { sizeName: str(info.sizeName) } : {}),
    resolution,
    hdr: /\bHDR10?\b|HLG/.test(flags),
    dolbyVision: /\bDV\b|DOLBY.?VISION/.test(flags),
    hevc: /HEVC|H\.?265|X265/.test(flags)
  }
}
function normalizeItem(value: unknown, index: number): TorrentResult | null {
  const item = record(value)
  if (!item) return null
  const title = str(item.Title ?? item.title ?? item.name)
  if (!title) return null
  const tracker = str(item.Tracker ?? item.tracker ?? item.indexer ?? item.source)
  const magnetUri = str(item.MagnetUri ?? item.Magnet ?? item.magnetUri ?? item.magnet ?? item.download)
  const size = num(item.Size ?? item.size ?? item.length)
  const seeders = num(item.Seeders ?? item.seeders ?? item.seedersCount)
  const peers = num(item.Peers ?? item.peers ?? item.leechers)
  const info = item.info ?? item.Info ?? item.attributes ?? { voices: item.voices, quality: item.quality, videotype: item.videotype, types: item.types }
  return {
    id: str(item.Guid ?? item.guid ?? item.id) || tracker + '-' + index + '-' + title,
    title, tracker,
    category: str(item.CategoryDesc ?? item.category ?? item.categoryDesc),
    size, seeders, peers, magnetUri,
    downloadUrl: str(item.Link ?? item.link ?? item.downloadUrl),
    infoUrl: str(item.InfoUrl ?? item.Details ?? item.infoUrl),
    metadata: parseInfo(info, title)
  }
}
function parseTorznab(xml: string): TorrentResult[] {
  const items = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || []
  return items.map((item, index) => {
    const attrs = [...item.matchAll(/<attr\s+name=["']([^"']+)["']\s+value=["']([^"']*)["']\s*\/?>/gi)]
    const attr = (name: string) => attrs.find((entry) => entry[1].toLowerCase() === name.toLowerCase())?.[2] || ''
    const enclosure = item.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] || ''
    const itemLink = xmlTag(item, 'link') || enclosure
    const guid = xmlTag(item, 'guid')
    return normalizeItem({
      title: xmlTag(item, 'title'),
      guid,
      link: itemLink,
      magnet: xmlTag(item, 'magneturl') || attr('magneturl') || (itemLink.startsWith('magnet:') ? itemLink : guid.startsWith('magnet:') ? guid : ''),
      size: attr('size') || xmlTag(item, 'size'),
      seeders: attr('seeders'), peers: attr('peers'),
      tracker: attr('tracker') || attr('indexer') || xmlTag(item, 'jackettindexer'),
      category: xmlTag(item, 'category'),
      info: { voices: attr('voices'), quality: attr('quality'), videotype: attr('videotype') }
    }, index)
  }).filter((item): item is TorrentResult => item !== null)
}
async function request(url: URL, apiKey: string): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json, application/xml, text/xml, */*', 'User-Agent': 'Arev/1.0' }
  if (apiKey) { headers['X-Api-Key'] = apiKey; headers.Authorization = 'Bearer ' + apiKey }
  return fetch(url, { headers, signal: AbortSignal.timeout(25000) })
}
export async function searchJacRed(query: string, configuredBaseUrl?: string, configuredApiKey = ''): Promise<TorrentResult[]> {
  const q = query.trim()
  if (!q) return []
  const base = (configuredBaseUrl || process.env.AREV_JACRED_URL || 'https://jac.red').replace(/\/+$/, '')
  const key = configuredApiKey.trim() || process.env.AREV_JACRED_API_KEY?.trim() || ''
  const attempts = [
    { path: '/api/v1.0/torrents', params: { query: q, search: q } },
    { path: '/api/v2.0/indexers/jacred/results', params: { query: q } },
    { path: '/api/v2.0/indexers/all/results/torznab/api', params: { t: 'search', q } },
    { path: '/api/v2.0/indexers/all/results', params: { query: q } }
  ]
  const errors: string[] = []
  for (const attempt of attempts) {
    const url = new URL(attempt.path, base)
    Object.entries(attempt.params).forEach(([name, value]) => url.searchParams.set(name, value))
    if (key) url.searchParams.set('apikey', key)
    try {
      const response = await request(url, key)
      if (response.status === 429) {
        const retryAfter = response.headers.get('retry-after')
        const wait = retryAfter
          ? (Number.isFinite(Number(retryAfter)) ? ' Повторите попытку через ' + Math.max(1, Number(retryAfter)) + ' сек.' : ' Повторите попытку после ' + retryAfter + '.')
          : ' Подождите немного и повторите поиск.'
        throw new Error('JacRed временно ограничил частоту запросов (HTTP 429).' + wait)
      }
      if (!response.ok) { errors.push('HTTP ' + response.status); continue }
      const body = await response.text()
      if (body.trim().startsWith('<')) {
        const results = parseTorznab(body)
        if (results.length || /<channel|<rss|<feed/i.test(body)) return results
        errors.push('Torznab вернул пустой или неизвестный XML')
        continue
      }
      let payload: unknown
      try { payload = JSON.parse(body) } catch { errors.push('Не удалось разобрать JSON'); continue }
      const root = record(payload)
      const nested = record(root?.data)
      const raw = Array.isArray(payload) ? payload : root?.Results ?? root?.results ?? root?.torrents ?? root?.items ?? (Array.isArray(root?.data) ? root.data : nested?.Results ?? nested?.results ?? nested?.torrents ?? nested?.items)
      if (Array.isArray(raw)) return raw.map(normalizeItem).filter((item): item is TorrentResult => item !== null)
      errors.push('Неизвестная структура JSON')
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('JacRed временно ограничил частоту запросов')) {
        throw error
      }
      errors.push(error instanceof Error ? error.message : 'Ошибка соединения')
    }
  }
  throw new Error('Не удалось получить результаты JacRed. ' + errors.slice(-3).join('; '))
}
