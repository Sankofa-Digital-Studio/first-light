import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEGACY_DESIGN_KEY,
  LEGACY_IMPORT_KEY,
  VAULT_STORAGE_KEY,
  createEmptyVaultState,
  loadVaultState,
  mergeRestoredVault,
  saveVaultState,
} from '../../src/lib/storage.ts'

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value))
    },
    removeItem: (key) => {
      map.delete(key)
    },
    dump: () => Object.fromEntries(map.entries()),
  }
}

test('loadVaultState migrates legacy light-import and light-design keys without keeping text in templates', () => {
  const mem = createMemoryStorage({
    [LEGACY_IMPORT_KEY]: JSON.stringify([
      { row: '[12/20, 08:00] River: Migrated dawn note.', name: 'River', body: 'Migrated dawn note.', date: '20 Dec · 08:00' },
    ]),
    [LEGACY_DESIGN_KEY]: JSON.stringify([
      { title: 'Warm Morning', owner: 'River', level: 68, font: 'Regular', style: 2, text: 'MUST BE STRIPPED' },
    ]),
  })

  const state = loadVaultState(mem)
  assert.equal(state.imported.length, 1)
  assert.ok(state.imported[0].id.startsWith('msg-'))
  assert.equal(state.templates.length, 1)
  assert.equal(state.templates[0].title, 'Warm Morning')
  assert.equal('text' in state.templates[0], false)
  assert.ok(mem.getItem(VAULT_STORAGE_KEY))
})

test('saveVaultState handles quota errors gracefully and returns false', () => {
  const broken = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
  }
  assert.equal(saveVaultState(createEmptyVaultState(), broken), false)
})

test('mergeRestoredVault deduplicates messages and templates cleanly', () => {
  const current = {
    ...createEmptyVaultState(),
    imported: [
      { id: 'm1', row: '[12/20, 08:00] River: One', name: 'River', body: 'One', date: '20 Dec · 08:00', source: 'import' },
    ],
    templates: [
      {
        id: 't1',
        title: 'Sunrise',
        owner: 'River',
        level: 50,
        font: 'Light',
        style: 0,
        aspect: 'wallpaper',
        align: 'left',
        placement: 'top',
        showAttribution: false,
        showFrame: false,
      },
    ],
  }

  const incoming = {
    ...createEmptyVaultState(),
    imported: [
      { id: 'm1', row: '[12/20, 08:00] River: One', name: 'River', body: 'One', date: '20 Dec · 08:00', source: 'import' },
      { id: 'm2', row: '[12/21, 08:00] River: Two', name: 'River', body: 'Two', date: '21 Dec · 08:00', source: 'composed' },
    ],
    keptIds: ['m2'],
    templates: [
      { ...current.templates[0] },
      { ...current.templates[0], id: 't2', title: 'Moonlight', style: 2 },
    ],
  }

  const merged = mergeRestoredVault(current, incoming, 'merge')
  assert.equal(merged.imported.length, 2)
  assert.equal(merged.templates.length, 2)
  assert.deepEqual(merged.keptIds, ['m2'])
})
