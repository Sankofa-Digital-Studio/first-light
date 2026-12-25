import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CARD_ASPECTS,
  LIGHT_MOODS,
  buildSceneFilter,
  clampLevel,
  computeCardFontSpec,
  computeCoverRect,
  wrapCardLines,
} from '../../src/lib/cardLayout.ts'

test('card aspect presets define expected print and social dimensions', () => {
  assert.deepEqual(
    [CARD_ASPECTS.wallpaper.width, CARD_ASPECTS.wallpaper.height],
    [1080, 2340],
  )
  assert.deepEqual([CARD_ASPECTS.story.width, CARD_ASPECTS.story.height], [1080, 1920])
  assert.deepEqual([CARD_ASPECTS.postcard.width, CARD_ASPECTS.postcard.height], [1080, 1350])
  assert.deepEqual([CARD_ASPECTS.square.width, CARD_ASPECTS.square.height], [1080, 1080])
  assert.equal(LIGHT_MOODS.length, 5)
})

test('computeCoverRect crops cleanly inside source bounds without distortion', () => {
  const sq = computeCoverRect(852, 1846, 1080, 1080, 0.5, 0.53)
  assert.ok(sq.sx >= 0 && sq.sy >= 0)
  assert.ok(sq.sx + sq.sw <= 852 + 0.01)
  assert.ok(sq.sy + sq.sh <= 1846 + 0.01)
  assert.ok(Math.abs(sq.sw / sq.sh - 1) < 0.001)

  const wide = computeCoverRect(1846, 852, 1080, 1920, 0.5, 0.5)
  assert.ok(Math.abs(wide.sw / wide.sh - 1080 / 1920) < 0.001)
})

test('wrapCardLines preserves explicit newlines and splits overly long tokens', () => {
  const measure = (s) => s.length * 10
  const lines = wrapCardLines('First calm morning\nSecond line continues', 120, measure)
  assert.deepEqual(lines, ['First calm', 'morning', 'Second line', 'continues'])

  const broken = wrapCardLines('Supercalifragilistic', 60, measure)
  assert.ok(broken.length >= 3)
  assert.equal(broken.join(''), 'Supercalifragilistic')
})

test('buildSceneFilter clamps light level and formats font specs', () => {
  assert.equal(clampLevel(150), 100)
  assert.equal(clampLevel(-12), 0)
  assert.match(buildSceneFilter(50, 0), /^brightness\(1\.000\)$/)
  assert.match(buildSceneFilter(50, 2), /hue-rotate\(162deg\)/)
  assert.match(computeCardFontSpec('Serif', 48), /Georgia/)
  assert.match(computeCardFontSpec('Light', 48), /^300 48px Inter/)
})
