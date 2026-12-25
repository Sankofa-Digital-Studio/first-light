import {
  CARD_ASPECTS,
  LIGHT_MOODS,
  buildSceneFilter,
  computeCardFontSpec,
  computeCoverRect,
  wrapCardLines,
  type CardAlign,
  type CardAspectId,
  type CardFontId,
  type CardMoodId,
  type CardPlacement,
} from './cardLayout'

export interface CardRenderOptions {
  line: string
  attribution: string
  aspect: CardAspectId
  mood: CardMoodId
  level: number
  font: CardFontId
  align: CardAlign
  placement: CardPlacement
  showAttribution: boolean
  showFrame: boolean
}

export async function renderCardToBlob(
  opts: CardRenderOptions,
  imageSrc = '/dawn.png',
): Promise<Blob> {
  const text = opts.line.trim()
  if (!text) throw new Error('Enter card text before exporting.')

  const preset = CARD_ASPECTS[opts.aspect] ?? CARD_ASPECTS.wallpaper
  const moodPreset = LIGHT_MOODS[opts.mood] ?? LIGHT_MOODS[0]
  const { width, height } = preset

  await document.fonts?.ready

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context is unavailable.')

  const image = new Image()
  image.src = imageSrc
  await image.decode()

  const cover = computeCoverRect(image.naturalWidth, image.naturalHeight, width, height, 0.5, 0.53)
  ctx.save()
  ctx.filter = buildSceneFilter(opts.level, opts.mood)
  ctx.drawImage(image, cover.sx, cover.sy, cover.sw, cover.sh, 0, 0, width, height)
  ctx.restore()

  // Radial sunrise orb aligned with live preview
  const orbX = width * 0.53
  const orbY = height * (0.53 - opts.level * 0.0019)
  const orbRadius = width * 0.42
  const orbAlpha = Math.max(0.08, Math.min(0.85, opts.level / 130))
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = orbAlpha
  const orbGrad = ctx.createRadialGradient(orbX, orbY, width * 0.015, orbX, orbY, orbRadius)
  orbGrad.addColorStop(0, '#ffffff')
  orbGrad.addColorStop(0.14, moodPreset.glowCore)
  orbGrad.addColorStop(0.45, moodPreset.glowOuter)
  orbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = orbGrad
  ctx.fillRect(0, 0, width, height)
  ctx.restore()

  // Smooth placement-aware scrim for legible copy without harsh boxed corners
  const scrim = ctx.createLinearGradient(0, 0, 0, height)
  if (opts.placement === 'bottom') {
    scrim.addColorStop(0, 'rgba(0, 20, 24, 0.25)')
    scrim.addColorStop(0.42, 'rgba(0, 20, 24, 0.1)')
    scrim.addColorStop(0.75, 'rgba(0, 18, 22, 0.68)')
    scrim.addColorStop(1, 'rgba(0, 14, 18, 0.9)')
  } else if (opts.placement === 'center') {
    scrim.addColorStop(0, 'rgba(0, 18, 22, 0.45)')
    scrim.addColorStop(0.5, 'rgba(0, 18, 22, 0.64)')
    scrim.addColorStop(1, 'rgba(0, 18, 22, 0.56)')
  } else {
    scrim.addColorStop(0, 'rgba(0, 18, 22, 0.78)')
    scrim.addColorStop(0.36, 'rgba(0, 18, 22, 0.52)')
    scrim.addColorStop(0.65, 'rgba(0, 18, 22, 0.08)')
    scrim.addColorStop(1, 'rgba(0, 14, 18, 0.55)')
  }
  ctx.fillStyle = scrim
  ctx.fillRect(0, 0, width, height)

  const padX = opts.showFrame ? 92 : 72
  const maxWidth = width - padX * 2
  const maxBlockHeight = height * (opts.aspect === 'square' ? 0.56 : opts.aspect === 'postcard' ? 0.46 : 0.34)
  const attrSpace = opts.showAttribution && opts.attribution.trim() ? 64 : 0

  let size = opts.aspect === 'square' ? 76 : 86
  let lines: string[] = ['']
  const lineHeightFactor = opts.font === 'Serif' ? 1.24 : 1.18

  while (size >= 24) {
    ctx.font = computeCardFontSpec(opts.font, size)
    lines = wrapCardLines(text, maxWidth, (s) => ctx.measureText(s).width)
    const blockH = lines.length * size * lineHeightFactor + attrSpace
    if (blockH <= maxBlockHeight && lines.every((l) => ctx.measureText(l).width <= maxWidth + 2)) {
      break
    }
    size -= 2
  }

  const finalBlockH = lines.length * size * lineHeightFactor + attrSpace
  if (size < 24 || finalBlockH > maxBlockHeight + size) {
    throw new Error('Shorten this line slightly so it fits cleanly on the selected format.')
  }

  if (opts.showFrame) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 226, 148, 0.32)'
    ctx.lineWidth = 2
    ctx.strokeRect(42, 42, width - 84, height - 84)
    ctx.restore()
  }

  let startY = 0
  if (opts.placement === 'top') {
    startY = height * 0.085 + size
  } else if (opts.placement === 'center') {
    startY = (height - finalBlockH) / 2 + size
  } else {
    startY = height - height * 0.09 - finalBlockH + size
  }

  const textX = opts.align === 'center' ? width / 2 : padX
  ctx.textAlign = opts.align
  ctx.textBaseline = 'alphabetic'
  ctx.font = computeCardFontSpec(opts.font, size)
  ctx.fillStyle = '#f9fcfc'
  ctx.shadowColor = 'rgba(0, 18, 22, 0.55)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 4

  lines.forEach((line, idx) => {
    ctx.fillText(line, textX, startY + idx * size * lineHeightFactor)
  })

  if (opts.showAttribution && opts.attribution.trim()) {
    ctx.shadowBlur = 8
    ctx.fillStyle = '#ffe294'
    ctx.font = '400 28px Inter, system-ui, sans-serif'
    const attrY = startY + (lines.length - 1) * size * lineHeightFactor + 52
    ctx.fillText(opts.attribution.trim(), textX, attrY)
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Unable to generate PNG export.')
  return blob
}

export function downloadCardPng(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function canCopyCardImage(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.clipboard?.write) &&
    typeof globalThis.ClipboardItem !== 'undefined'
  )
}

export async function copyCardToClipboard(blob: Blob): Promise<void> {
  if (!canCopyCardImage()) {
    throw new Error('Image clipboard copy is unavailable in this browser.')
  }
  const item = new ClipboardItem({ 'image/png': blob })
  await navigator.clipboard.write([item])
}

export function canShareCard(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  if (typeof navigator.canShare !== 'function') return false
  try {
    const sample = new File([new Uint8Array([0])], 'first-light.png', { type: 'image/png' })
    return navigator.canShare({ files: [sample] })
  } catch {
    return false
  }
}

export async function shareCardImage(blob: Blob, filename: string, titleText: string): Promise<boolean> {
  if (!canShareCard()) return false
  const file = new File([blob], filename, { type: 'image/png' })
  await navigator.share({ files: [file], title: 'First Light', text: titleText.slice(0, 120) })
  return true
}
