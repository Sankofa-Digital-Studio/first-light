import assert from 'node:assert/strict'
import test from 'node:test'
import { createComposedMessage, original, parse, parts, validateImport } from '../../src/messages.ts'

test('seed messages parse cleanly as fictional River entries', () => {
  assert.equal(original.length, 7)
  assert.ok(original.every((m) => m.name === 'River' && m.source === 'seed' && m.id.startsWith('seed-')))
})

test('parse supports both iOS bracketed and Android dash WhatsApp exports including multi-line', () => {
  const ios = `[12/19/2026, 08:15] Jordan: First line of thought.\nSecond line preserved.\n[12/20/26, 9:05 AM] Jordan: I pray for calm mornings.`
  const parsedIos = parse(ios)
  assert.equal(parsedIos.length, 2)
  assert.equal(parsedIos[0].name, 'Jordan')
  assert.equal(parsedIos[0].date, '19 Dec 2026 · 08:15')
  assert.match(parsedIos[0].body, /Second line preserved/)
  assert.equal(parsedIos[1].date, '20 Dec 2026 · 9:05 AM')

  const android = `19/12/2026, 08:30 - Avery: Morning light on the harbor.\n20/12/2026, 09:10 AM - Avery: I love you quietly.`
  const parsedAndroid = parse(android)
  assert.equal(parsedAndroid.length, 2)
  assert.equal(parsedAndroid[0].date, '19 Dec 2026 · 08:30')
  assert.equal(parsedAndroid[1].name, 'Avery')
  assert.equal(parsedAndroid[1].date, '20 Dec 2026 · 09:10 AM')
})

test('parse rejects invalid calendar dates and malformed rows', () => {
  assert.equal(parse('[13/45, 08:00] River: Invalid').length, 0)
  assert.equal(parse('Random non-export text').length, 0)
})

test('validateImport skips existing and duplicate rows and reports speakers', () => {
  const raw = [
    original[0].row,
    '[12/22, 08:00] Morgan: A bright dawn.',
    '[12/22, 08:00] Morgan: A bright dawn.',
    '[12/23, 09:00] Taylor: Quiet rain outside.',
  ].join('\n')

  const result = validateImport(raw, original)
  assert.equal(result.valid, true)
  assert.equal(result.fresh.length, 2)
  assert.equal(result.duplicateCount, 2)
  assert.deepEqual(result.speakers, ['Morgan', 'Taylor'])
})

test('createComposedMessage builds unique composed memory', () => {
  const msg = createComposedMessage({
    name: 'River',
    dateLabel: '25 Dec 2026 · Dawn',
    body: 'I pray for gentle steps ahead.',
    now: new Date('2026-12-25T06:00:00Z'),
  })
  assert.equal(msg.source, 'composed')
  assert.equal(msg.name, 'River')
  assert.equal(msg.date, '25 Dec 2026 · Dawn')
  assert.ok(msg.id.startsWith('cmp-'))
})

test('parts classifies Prayers, Jokes, Love notes, Everyday and honors overrides', () => {
  const body = `Incoming joke\nWhy did the cloud stay?\n\nI pray for peace.\n\nI love you deeply.\n\nTea by the window.`
  const initial = parts(body, 'msg-1')
  assert.deepEqual(
    initial.map((entry) => entry.kind),
    ['Jokes', 'Prayers', 'Love notes', 'Everyday'],
  )
  const overridden = parts(body, 'msg-1', { 'msg-1#3': 'Prayers' })
  assert.equal(overridden[3].kind, 'Prayers')
  assert.equal(overridden[3].defaultKind, 'Everyday')
})
