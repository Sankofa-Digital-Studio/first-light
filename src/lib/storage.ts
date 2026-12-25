import type { MemoryMessage, PassageKind } from '../messages.ts'
import type {
  CardAlign,
  CardAspectId,
  CardFontId,
  CardMoodId,
  CardPlacement,
} from './cardLayout.ts'
import type { VaultLockRecord } from './vaultCrypto.ts'

export type SoundscapeId = 'dawn' | 'water' | 'night'

export interface CardTemplate {
  id: string
  title: string
  owner: string
  level: number
  font: CardFontId
  style: CardMoodId
  aspect: CardAspectId
  align: CardAlign
  placement: CardPlacement
  showAttribution: boolean
  showFrame: boolean
}

export interface UserPreferences {
  soundscape: SoundscapeId
  volume: number
}

export interface VaultState {
  version: 1
  imported: MemoryMessage[]
  keptIds: string[]
  pinnedHomeId: string | null
  categoryOverrides: Record<string, PassageKind>
  templates: CardTemplate[]
  preferences: UserPreferences
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}

export const VAULT_STORAGE_KEY = 'fl-vault-v1'
export const LOCK_STORAGE_KEY = 'fl-lock-v1'
export const LEGACY_IMPORT_KEY = 'light-import'
export const LEGACY_DESIGN_KEY = 'light-design'

export const DEFAULT_PREFERENCES: UserPreferences = {
  soundscape: 'dawn',
  volume: 0.65,
}

export function createEmptyVaultState(): VaultState {
  return {
    version: 1,
    imported: [],
    keptIds: [],
    pinnedHomeId: null,
    categoryOverrides: {},
    templates: [],
    preferences: { ...DEFAULT_PREFERENCES },
  }
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null
  } catch {
    return null
  }
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw)
    return (parsed ?? fallback) as T
  } catch {
    return fallback
  }
}

function legacyHashId(input: string): string {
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

function normalizeMessage(entry: unknown): MemoryMessage | null {
  if (!entry || typeof entry !== 'object') return null
  const m = entry as Partial<MemoryMessage>
  if (typeof m.row !== 'string' || typeof m.name !== 'string' || typeof m.body !== 'string') {
    return null
  }
  if (typeof m.date !== 'string') return null
  const source = m.source === 'composed' ? 'composed' : 'import'
  return {
    id: typeof m.id === 'string' && m.id ? m.id : `msg-${legacyHashId(m.row)}`,
    row: m.row,
    name: m.name,
    body: m.body,
    date: m.date,
    source,
  }
}

function normalizeTemplate(entry: unknown, index: number): CardTemplate | null {
  if (!entry || typeof entry !== 'object') return null
  const t = entry as Partial<CardTemplate>
  if (typeof t.title !== 'string' || !t.title.trim()) return null
  const owner = typeof t.owner === 'string' && t.owner ? t.owner : 'River'
  const font: CardFontId = t.font === 'Regular' || t.font === 'Serif' ? t.font : 'Light'
  const styleVal = Number(t.style)
  const style: CardMoodId =
    styleVal === 1 || styleVal === 2 || styleVal === 3 || styleVal === 4 ? styleVal : 0
  const aspect: CardAspectId =
    t.aspect === 'story' || t.aspect === 'postcard' || t.aspect === 'square'
      ? t.aspect
      : 'wallpaper'
  const align: CardAlign = t.align === 'center' ? 'center' : 'left'
  const placement: CardPlacement =
    t.placement === 'center' || t.placement === 'bottom' ? t.placement : 'top'
  const level = typeof t.level === 'number' && Number.isFinite(t.level) ? Math.max(0, Math.min(100, t.level)) : 50

  return {
    id: typeof t.id === 'string' && t.id ? t.id : `tpl-${legacyHashId(`${owner}:${t.title}:${index}`)}`,
    title: t.title.trim(),
    owner,
    level,
    font,
    style,
    aspect,
    align,
    placement,
    showAttribution: Boolean(t.showAttribution),
    showFrame: Boolean(t.showFrame),
  }
}

function normalizeVaultState(raw: unknown): VaultState {
  const base = createEmptyVaultState()
  if (!raw || typeof raw !== 'object') return base
  const obj = raw as Partial<VaultState>
  const imported = Array.isArray(obj.imported)
    ? obj.imported.map(normalizeMessage).filter((x): x is MemoryMessage => x !== null)
    : []
  const keptIds = Array.isArray(obj.keptIds)
    ? Array.from(new Set(obj.keptIds.filter((id): id is string => typeof id === 'string')))
    : []
  const pinnedHomeId = typeof obj.pinnedHomeId === 'string' && obj.pinnedHomeId ? obj.pinnedHomeId : null
  const categoryOverrides: Record<string, PassageKind> = {}
  if (obj.categoryOverrides && typeof obj.categoryOverrides === 'object') {
    for (const [k, v] of Object.entries(obj.categoryOverrides)) {
      if (v === 'Prayers' || v === 'Jokes' || v === 'Love notes' || v === 'Everyday') {
        categoryOverrides[k] = v
      }
    }
  }
  const templates = Array.isArray(obj.templates)
    ? obj.templates.map(normalizeTemplate).filter((x): x is CardTemplate => x !== null)
    : []
  const soundscape: SoundscapeId =
    obj.preferences?.soundscape === 'water' || obj.preferences?.soundscape === 'night'
      ? obj.preferences.soundscape
      : 'dawn'
  const rawVol = obj.preferences?.volume
  const volume =
    typeof rawVol === 'number' && Number.isFinite(rawVol) ? Math.max(0.05, Math.min(1, rawVol)) : 0.65

  return {
    version: 1,
    imported,
    keptIds,
    pinnedHomeId,
    categoryOverrides,
    templates,
    preferences: { soundscape, volume },
  }
}

export function loadVaultState(storage: StorageLike | null = defaultStorage()): VaultState {
  if (!storage) return createEmptyVaultState()
  const existing = safeParseJson<unknown>(storage.getItem(VAULT_STORAGE_KEY), null)
  if (existing) return normalizeVaultState(existing)

  // Non-destructive migration from v0.1.0 keys
  const legacyImported = safeParseJson<unknown[]>(storage.getItem(LEGACY_IMPORT_KEY), [])
  const legacyDesigns = safeParseJson<unknown[]>(storage.getItem(LEGACY_DESIGN_KEY), [])
  const migrated = normalizeVaultState({
    version: 1,
    imported: Array.isArray(legacyImported) ? legacyImported : [],
    templates: Array.isArray(legacyDesigns)
      ? legacyDesigns.map((d) => {
          if (!d || typeof d !== 'object') return null
          const item = d as Record<string, unknown>
          // Explicitly drop any accidental text fields from templates
          return {
            title: item.title,
            owner: item.owner,
            level: item.level,
            font: item.font,
            style: item.style,
          }
        })
      : [],
  })

  if (migrated.imported.length || migrated.templates.length) {
    saveVaultState(migrated, storage)
  }
  return migrated
}

export function saveVaultState(
  state: VaultState,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false
  try {
    const cleanTemplates = state.templates.map((tpl) => ({
      id: tpl.id,
      title: tpl.title,
      owner: tpl.owner,
      level: tpl.level,
      font: tpl.font,
      style: tpl.style,
      aspect: tpl.aspect,
      align: tpl.align,
      placement: tpl.placement,
      showAttribution: tpl.showAttribution,
      showFrame: tpl.showFrame,
    }))
    const payload: VaultState = {
      ...state,
      version: 1,
      templates: cleanTemplates,
    }
    storage.setItem(VAULT_STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

export function loadLockRecord(storage: StorageLike | null = defaultStorage()): VaultLockRecord | null {
  if (!storage) return null
  const parsed = safeParseJson<Partial<VaultLockRecord> | null>(storage.getItem(LOCK_STORAGE_KEY), null)
  if (
    !parsed ||
    parsed.version !== 1 ||
    typeof parsed.salt !== 'string' ||
    typeof parsed.hash !== 'string' ||
    typeof parsed.iterations !== 'number'
  ) {
    return null
  }
  return {
    version: 1,
    iterations: parsed.iterations,
    salt: parsed.salt,
    hash: parsed.hash,
  }
}

export function saveLockRecord(
  record: VaultLockRecord | null,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false
  try {
    if (!record) {
      storage.removeItem?.(LOCK_STORAGE_KEY)
      if (!storage.removeItem) storage.setItem(LOCK_STORAGE_KEY, '')
      return true
    }
    storage.setItem(LOCK_STORAGE_KEY, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

export function exportVaultPayload(state: VaultState): VaultState {
  return normalizeVaultState(state)
}

export function mergeRestoredVault(
  current: VaultState,
  incomingRaw: unknown,
  mode: 'merge' | 'replace',
): VaultState {
  const incoming = normalizeVaultState(incomingRaw)
  if (mode === 'replace') return incoming

  const seenRows = new Set(current.imported.map((m) => m.row))
  const imported = [...current.imported]
  for (const msg of incoming.imported) {
    if (!seenRows.has(msg.row)) {
      seenRows.add(msg.row)
      imported.push(msg)
    }
  }

  const keptIds = Array.from(new Set([...current.keptIds, ...incoming.keptIds]))
  const categoryOverrides = { ...current.categoryOverrides, ...incoming.categoryOverrides }

  const seenTpl = new Set(current.templates.map((t) => `${t.owner}:${t.title.toLowerCase()}`))
  const templates = [...current.templates]
  for (const tpl of incoming.templates) {
    const key = `${tpl.owner}:${tpl.title.toLowerCase()}`
    if (!seenTpl.has(key)) {
      seenTpl.add(key)
      templates.push(tpl)
    }
  }

  return {
    version: 1,
    imported,
    keptIds,
    pinnedHomeId: current.pinnedHomeId ?? incoming.pinnedHomeId,
    categoryOverrides,
    templates,
    preferences: current.preferences,
  }
}
