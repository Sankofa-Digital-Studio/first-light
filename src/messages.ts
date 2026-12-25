export const seed = `[12/10, 08:00] River: Thank you for the walk by the sea.
[12/11, 08:00] River: Keep a place for me at the window.
[12/12, 08:00] River: I saved the first photograph.
[12/13, 08:00] River: The train came in just before sunset.
[12/14, 08:00] River: I found the letter inside the book.
[12/15, 08:00] River: One more weekend in the mountains?
[12/16, 08:00] River: Let us make another memory.`

export type PassageKind = 'Prayers' | 'Jokes' | 'Love notes' | 'Everyday'
export type MessageSource = 'seed' | 'import' | 'composed'

export interface MemoryMessage {
  id: string
  row: string
  name: string
  body: string
  date: string
  source: MessageSource
}

export interface MemoryPart {
  id: string
  index: number
  kind: PassageKind
  defaultKind: PassageKind
  p: string
}

export interface ImportValidation {
  parsed: MemoryMessage[]
  fresh: MemoryMessage[]
  duplicateCount: number
  valid: boolean
  speakers: string[]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const IOS_HEADER_RE =
  /^\[(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,\s*([^\]]+)\]\s+([^:\n]+):\s*([\s\S]+)$/
const ANDROID_HEADER_RE =
  /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*-\s*([^:\n]+):\s*([\s\S]+)$/
const RECORD_SPLIT_RE =
  /\n(?=\[\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,\s*[^\]]+\]\s+|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\s*-\s+)/

export function hashId(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= ch + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

function normalizeYear(rawYear?: string): string {
  if (!rawYear) return ''
  if (rawYear.length === 2) {
    const yy = Number(rawYear)
    return String(yy >= 70 ? 1900 + yy : 2000 + yy)
  }
  return rawYear
}

function formatDateLabel(a: number, b: number, rawYear: string | undefined, time: string): string | null {
  let month = a
  let day = b
  if (a > 12 && b >= 1 && b <= 12) {
    day = a
    month = b
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const year = normalizeYear(rawYear)
  const cleanTime = time.trim()
  return `${day} ${MONTHS[month - 1]}${year ? ` ${year}` : ''} · ${cleanTime}`
}

function parseSingleRow(row: string, source: MessageSource): MemoryMessage | null {
  const ios = row.match(IOS_HEADER_RE)
  const android = ios ? null : row.match(ANDROID_HEADER_RE)
  const match = ios ?? android
  if (!match) return null

  const [, rawA, rawB, rawYear, time, rawName, rawBody] = match
  const date = formatDateLabel(Number(rawA), Number(rawB), rawYear, time)
  const name = rawName.trim()
  const body = rawBody.trimEnd()
  if (!date || !name || !body.trim()) return null

  return {
    id: `${source === 'seed' ? 'seed' : 'msg'}-${hashId(row)}`,
    row,
    name,
    body,
    date,
    source,
  }
}

export function parse(raw: string, source: MessageSource = 'import'): MemoryMessage[] {
  const normalized = raw.replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []
  return normalized
    .split(RECORD_SPLIT_RE)
    .map((chunk) => parseSingleRow(chunk.trimEnd(), source))
    .filter((entry): entry is MemoryMessage => entry !== null)
}

export function validateImport(raw: string, existing: MemoryMessage[]): ImportValidation {
  const trimmed = raw.replace(/\r\n?/g, '\n').trim()
  if (!trimmed) {
    return { parsed: [], fresh: [], duplicateCount: 0, valid: false, speakers: [] }
  }
  const parsed = parse(trimmed, 'import')
  const reconstructed = parsed.map((entry) => entry.row).join('\n')
  const valid = parsed.length > 0 && reconstructed === trimmed
  const existingRows = new Set(existing.map((entry) => entry.row))
  const seen = new Set<string>()
  const fresh: MemoryMessage[] = []
  let duplicateCount = 0

  for (const item of parsed) {
    if (existingRows.has(item.row) || seen.has(item.row)) {
      duplicateCount += 1
      continue
    }
    seen.add(item.row)
    fresh.push(item)
  }

  const speakers = Array.from(new Set(fresh.map((entry) => entry.name)))
  return { parsed, fresh, duplicateCount, valid, speakers }
}

export function createComposedMessage(params: {
  name: string
  dateLabel?: string
  body: string
  now?: Date
}): MemoryMessage {
  const name = params.name.trim() || 'Private Note'
  const body = params.body.replace(/\r\n?/g, '\n').trim()
  const now = params.now ?? new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const year = String(now.getFullYear())
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const defaultDate = `${now.getDate()} ${MONTHS[now.getMonth()]} ${year} · ${hh}:${mm}`
  const date = params.dateLabel?.trim() || defaultDate
  const uniqueStamp =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  const row = `[${month}/${day}/${year}, ${hh}:${mm}] ${name}: ${body}`

  return {
    id: `cmp-${hashId(`${row}:${uniqueStamp}`)}`,
    row,
    name,
    body,
    date,
    source: 'composed',
  }
}

export const original: MemoryMessage[] = parse(seed, 'seed')

export function parts(
  body: string,
  messageId = '',
  overrides?: Record<string, PassageKind>,
): MemoryPart[] {
  let joke = false
  let index = 0
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .flatMap((block) => {
      let current = block.trim()
      if (!current) return []
      if (/^Incoming/i.test(current)) {
        joke = true
        current = current.replace(/^Incoming.*\n?/, '').trim()
        if (!current) return []
      }
      if (/^(I pray|Heavenly|May |Lord |Dear God)/i.test(current)) {
        joke = false
        const id = messageId ? `${messageId}#${index}` : `p#${index}`
        const defaultKind: PassageKind = 'Prayers'
        const part: MemoryPart = {
          id,
          index,
          defaultKind,
          kind: overrides?.[id] ?? defaultKind,
          p: current,
        }
        index += 1
        return [part]
      }
      if (joke) {
        const id = messageId ? `${messageId}#${index}` : `p#${index}`
        const defaultKind: PassageKind = 'Jokes'
        const part: MemoryPart = {
          id,
          index,
          defaultKind,
          kind: overrides?.[id] ?? defaultKind,
          p: current,
        }
        index += 1
        return [part]
      }
      return current.split('\n').flatMap((line) => {
        const cleaned = line.trim()
        if (!cleaned) return []
        const id = messageId ? `${messageId}#${index}` : `p#${index}`
        const defaultKind: PassageKind = /I love you/i.test(cleaned) ? 'Love notes' : 'Everyday'
        const part: MemoryPart = {
          id,
          index,
          defaultKind,
          kind: overrides?.[id] ?? defaultKind,
          p: cleaned,
        }
        index += 1
        return [part]
      })
    })
}
