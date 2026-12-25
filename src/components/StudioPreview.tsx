import {
  CARD_ASPECTS,
  LIGHT_MOODS,
  buildSceneFilter,
  type CardAlign,
  type CardAspectId,
  type CardFontId,
  type CardMoodId,
  type CardPlacement,
} from '../lib/cardLayout'

export interface StudioPreviewProps {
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

export function StudioPreview({
  line,
  attribution,
  aspect,
  mood,
  level,
  font,
  align,
  placement,
  showAttribution,
  showFrame,
}: StudioPreviewProps) {
  const preset = CARD_ASPECTS[aspect]
  const moodPreset = LIGHT_MOODS[mood] ?? LIGHT_MOODS[0]
  const filter = buildSceneFilter(level, mood)
  const orbShift = (53 - level * 0.19).toFixed(2)
  const displayCopy = line.trim() || 'Write a quiet line to preview your card.'
  const charLen = displayCopy.length
  const fontSize =
    aspect === 'square'
      ? charLen > 90
        ? 'clamp(13px, 4.2cqi, 17px)'
        : charLen > 52
          ? 'clamp(15px, 5cqi, 21px)'
          : 'clamp(18px, 6.4cqi, 26px)'
      : charLen > 90
        ? 'clamp(13px, 4.6cqi, 18px)'
        : charLen > 52
          ? 'clamp(15px, 5.6cqi, 22px)'
          : 'clamp(18px, 7.1cqi, 27px)'

  const fontFamily =
    font === 'Serif' ? 'Georgia, "Times New Roman", serif' : 'Inter, system-ui, sans-serif'
  const fontWeight = font === 'Light' ? 300 : 400

  return (
    <figure className="fl-preview-wrap">
      <div
        className={`fl-preview-card fl-place-${placement}`}
        style={{ aspectRatio: `${preset.width} / ${preset.height}` }}
        aria-label={`Live card preview in ${preset.label} ${preset.ratioLabel} format`}
      >
        <picture>
          <source type="image/avif" srcSet="/dawn.avif" />
          <source type="image/webp" srcSet="/dawn.webp" />
          <img
            src="/dawn.png"
            alt=""
            width={852}
            height={1846}
            className="fl-preview-img"
            style={{ filter }}
          />
        </picture>
        <div
          className="fl-preview-orb"
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle closest-side, #ffffff 0%, ${moodPreset.glowCore} 18%, ${moodPreset.glowOuter} 42%, rgba(0, 0, 0, 0) 100%)`,
            transform: `translate3d(-50%, ${orbShift}%, 0)`,
            opacity: Math.max(0.1, level / 130),
          }}
        />
        <div className={`fl-preview-scrim fl-scrim-${placement}`} aria-hidden="true" />
        {showFrame && <div className="fl-preview-frame" aria-hidden="true" />}
        <div
          className="fl-preview-copy"
          style={{
            textAlign: align,
            fontFamily,
            fontWeight,
            fontSize,
          }}
        >
          <p className="fl-preview-text">{displayCopy}</p>
          {showAttribution && attribution.trim() && (
            <span className="fl-preview-attr">{attribution.trim()}</span>
          )}
        </div>
      </div>
      <figcaption className="fl-preview-caption">
        {preset.label} · {preset.width}×{preset.height} · {moodPreset.label}
      </figcaption>
    </figure>
  )
}
