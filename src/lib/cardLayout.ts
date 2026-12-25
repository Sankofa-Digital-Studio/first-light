export type CardAspectId = 'wallpaper' | 'story' | 'postcard' | 'square'
export type CardMoodId = 0 | 1 | 2 | 3 | 4
export type CardFontId = 'Light' | 'Regular' | 'Serif'
export type CardAlign = 'left' | 'center'
export type CardPlacement = 'top' | 'center' | 'bottom'

export interface CardAspectPreset {
  id: CardAspectId
  label: string
  ratioLabel: string
  width: number
  height: number
}

export interface LightMoodPreset {
  id: CardMoodId
  label: string
  filter: string
  glowCore: string
  glowOuter: string
}

export interface CoverRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

export const CARD_ASPECTS: Record<CardAspectId, CardAspectPreset> = {
  wallpaper: { id: 'wallpaper', label: 'Wallpaper', ratioLabel: '9:19.5', width: 1080, height: 2340 },
  story: { id: 'story', label: 'Story', ratioLabel: '9:16', width: 1080, height: 1920 },
  postcard: { id: 'postcard', label: 'Postcard', ratioLabel: '4:5', width: 1080, height: 1350 },
  square: { id: 'square', label: 'Square', ratioLabel: '1:1', width: 1080, height: 1080 },
}

export const CARD_ASPECT_LIST: CardAspectPreset[] = [
  CARD_ASPECTS.wallpaper,
  CARD_ASPECTS.story,
  CARD_ASPECTS.postcard,
  CARD_ASPECTS.square,
]

export const LIGHT_MOODS: LightMoodPreset[] = [
  { id: 0, label: 'Sunrise', filter: '', glowCore: '#fff7be', glowOuter: 'rgba(255, 190, 74, 0.8)' },
  {
    id: 1,
    label: 'Golden Hour',
    filter: ' saturate(1.22) sepia(.28) hue-rotate(-8deg)',
    glowCore: '#fff1b8',
    glowOuter: 'rgba(255, 157, 46, 0.82)',
  },
  {
    id: 2,
    label: 'Moonlight',
    filter: ' hue-rotate(162deg) saturate(.62)',
    glowCore: '#e8f6ff',
    glowOuter: 'rgba(123, 198, 232, 0.72)',
  },
  {
    id: 3,
    label: 'Ember',
    filter: ' sepia(.65) hue-rotate(-25deg)',
    glowCore: '#ffe2c2',
    glowOuter: 'rgba(232, 111, 56, 0.8)',
  },
  {
    id: 4,
    label: 'Still Mist',
    filter: ' saturate(.48) contrast(.94)',
    glowCore: '#f4fbfb',
    glowOuter: 'rgba(158, 210, 212, 0.65)',
  },
]

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 50
  return Math.max(0, Math.min(100, Math.round(level)))
}

export function buildSceneFilter(level: number, mood: CardMoodId): string {
  const safeLevel = clampLevel(level)
  const preset = LIGHT_MOODS[mood] ?? LIGHT_MOODS[0]
  return `brightness(${(0.4 + safeLevel * 0.012).toFixed(3)})${preset.filter}`
}

export function computeCardFontSpec(font: CardFontId, sizePx: number): string {
  if (font === 'Serif') return `400 ${sizePx}px Georgia, "Times New Roman", serif`
  if (font === 'Regular') return `400 ${sizePx}px Inter, system-ui, sans-serif`
  return `300 ${sizePx}px Inter, system-ui, sans-serif`
}

export function computeCoverRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  focalX = 0.5,
  focalY = 0.53,
): CoverRect {
  const safeSrcW = Math.max(1, srcW)
  const safeSrcH = Math.max(1, srcH)
  const safeDstW = Math.max(1, dstW)
  const safeDstH = Math.max(1, dstH)
  const srcAspect = safeSrcW / safeSrcH
  const dstAspect = safeDstW / safeDstH

  if (srcAspect > dstAspect) {
    const sw = safeSrcH * dstAspect
    const maxOffset = safeSrcW - sw
    const sx = Math.max(0, Math.min(maxOffset, safeSrcW * focalX - sw / 2))
    return { sx, sy: 0, sw, sh: safeSrcH }
  }

  const sh = safeSrcW / dstAspect
  const maxOffset = safeSrcH - sh
  const sy = Math.max(0, Math.min(maxOffset, safeSrcH * focalY - sh / 2))
  return { sx: 0, sy, sw: safeSrcW, sh }
}

function splitLongToken(token: string, maxWidth: number, measure: (s: string) => number): string[] {
  if (measure(token) <= maxWidth || token.length <= 1) return [token]
  const chunks: string[] = []
  let current = ''
  for (const ch of token) {
    const candidate = current + ch
    if (current && measure(candidate) > maxWidth) {
      chunks.push(current)
      current = ch
    } else {
      current = candidate
    }
  }
  if (current) chunks.push(current)
  return chunks
}

export function wrapCardLines(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
): string[] {
  const paragraphs = text.replace(/\r\n?/g, '\n').trim().split('\n')
  const lines: string[] = []
  const safeMax = Math.max(1, maxWidth)

  for (const para of paragraphs) {
    const trimmed = para.trim()
    if (!trimmed) {
      lines.push('')
      continue
    }
    const words = trimmed.split(/\s+/)
    let current = ''

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (measure(candidate) <= safeMax) {
        current = candidate
        continue
      }
      if (current) {
        lines.push(current)
        current = ''
      }
      if (measure(word) > safeMax) {
        const pieces = splitLongToken(word, safeMax, measure)
        lines.push(...pieces.slice(0, -1))
        current = pieces[pieces.length - 1]
      } else {
        current = word
      }
    }
    if (current) lines.push(current)
  }

  return lines.length ? lines : ['']
}
