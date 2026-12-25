import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Archive,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  Layers,
  Lock,
  PenLine,
  Pin,
  Search,
  Share2,
  ShieldCheck,
  Shuffle,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Download,
} from 'lucide-react'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import './prototype.css'
import { Install } from './install'
import {
  original,
  parts,
  validateImport,
  type MemoryMessage,
  type PassageKind,
} from './messages'
import {
  CARD_ASPECTS,
  CARD_ASPECT_LIST,
  LIGHT_MOODS,
  buildSceneFilter,
  type CardAlign,
  type CardAspectId,
  type CardFontId,
  type CardMoodId,
  type CardPlacement,
} from './lib/cardLayout'
import {
  canCopyCardImage,
  canShareCard,
  copyCardToClipboard,
  downloadCardPng,
  renderCardToBlob,
  shareCardImage,
} from './lib/cardRenderer'
import {
  loadLockRecord,
  loadVaultState,
  mergeRestoredVault,
  saveLockRecord,
  saveVaultState,
  type CardTemplate,
  type SoundscapeId,
  type VaultState,
} from './lib/storage'
import { AmbientAudioEngine, SOUNDSCAPES } from './lib/ambientAudio'
import { withViewTransition } from './lib/webPlatform'
import type { VaultLockRecord } from './lib/vaultCrypto'
import { StudioPreview } from './components/StudioPreview'
import { ToastRegion, type ToastItem } from './components/ToastRegion'
import { PrivacyVeil } from './components/PrivacyVeil'
import {
  ComposeMemoryDialog,
  ConfirmDeleteDialog,
  EncryptedVaultDialog,
  PrivacyLockDialog,
} from './components/VaultDialogs'

type ViewName = 'Home' | 'Preview' | 'Archive' | 'Library' | 'Original' | 'Studio' | 'People'
type LibraryFilter = 'Kept' | PassageKind

const FIRST_REFLECTION = 'Shine your light in his life and keep him steady.'
const LIBRARY_TABS: LibraryFilter[] = ['Kept', 'Prayers', 'Jokes', 'Love notes', 'Everyday']
const PASSAGE_KINDS: PassageKind[] = ['Prayers', 'Jokes', 'Love notes', 'Everyday']
const FONT_OPTIONS: CardFontId[] = ['Light', 'Regular', 'Serif']

const VIEW_TITLES: Record<ViewName, string> = {
  Home: 'First Light',
  Preview: 'Card Preview | First Light',
  Archive: 'Archive | First Light',
  Library: 'Library | First Light',
  Original: 'Original Message | First Light',
  Studio: 'Card Studio | First Light',
  People: 'People & Vault | First Light',
}

function getInitialView(): ViewName {
  if (typeof window === 'undefined') return 'Home'
  const param = new URLSearchParams(window.location.search).get('view')
  if (param === 'Archive' || param === 'Library' || param === 'Studio' || param === 'People') {
    return param
  }
  return 'Home'
}

function excerptForMessage(message: MemoryMessage): string {
  if (message.id === original[2]?.id) return FIRST_REFLECTION
  const firstPrayer = parts(message.body, message.id).find((entry) => entry.defaultKind === 'Prayers')
  const sourceText = firstPrayer?.p || message.body
  return sourceText.split(/[.?!](?=\s)/)[0].slice(0, 125)
}

function readFileAsText(file: File): Promise<string> {
  return file.text()
}

export default function Prototype() {
  const [vault, setVault] = useState<VaultState>(() => loadVaultState())
  const [lockRecord, setLockRecord] = useState<VaultLockRecord | null>(() => loadLockRecord())

  const all = useMemo<MemoryMessage[]>(() => [...original, ...vault.imported], [vault.imported])
  const speakers = useMemo(() => Array.from(new Set(all.map((entry) => entry.name))), [all])

  const [selectedId, setSelectedId] = useState<string>(() => {
    const initial = loadVaultState()
    const pool = [...original, ...initial.imported]
    if (initial.pinnedHomeId && pool.some((entry) => entry.id === initial.pinnedHomeId)) {
      return initial.pinnedHomeId
    }
    return original[2].id
  })

  const activeMessage = useMemo<MemoryMessage>(
    () => all.find((entry) => entry.id === selectedId) ?? original[2] ?? all[0],
    [all, selectedId],
  )

  const [page, setPage] = useState<ViewName>(() => getInitialView())
  const [line, setLine] = useState<string>(() => {
    const initial = loadVaultState()
    const pool = [...original, ...initial.imported]
    const pinned = initial.pinnedHomeId
      ? pool.find((entry) => entry.id === initial.pinnedHomeId)
      : undefined
    return pinned ? excerptForMessage(pinned) : FIRST_REFLECTION
  })

  const [level, setLevel] = useState(50)
  const [mood, setMood] = useState<CardMoodId>(0)
  const [font, setFont] = useState<CardFontId>('Light')
  const [aspect, setAspect] = useState<CardAspectId>('wallpaper')
  const [align, setAlign] = useState<CardAlign>('left')
  const [placement, setPlacement] = useState<CardPlacement>('top')
  const [showAttribution, setShowAttribution] = useState(false)
  const [showFrame, setShowFrame] = useState(false)

  const [rawImport, setRawImport] = useState('')
  const [archiveSearch, setArchiveSearch] = useState('')
  const [archiveKeptOnly, setArchiveKeptOnly] = useState(false)
  const [libraryTab, setLibraryTab] = useState<LibraryFilter>('Prayers')
  const [librarySearch, setLibrarySearch] = useState('')
  const [templateTitle, setTemplateTitle] = useState('')
  const [exporting, setExporting] = useState(false)

  const [veiled, setVeiled] = useState(false)
  const [composeOpen, setComposeOpen] = useState(false)
  const [vaultDialogOpen, setVaultDialogOpen] = useState(false)
  const [lockDialogOpen, setLockDialogOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'message' | 'template'
    id: string
    label: string
  } | null>(null)

  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastSeq = useRef(0)

  const audioRef = useRef<AmbientAudioEngine | null>(null)
  const [audioOn, setAudioOn] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)

  const canShare = useMemo(() => canShareCard(), [])
  const canCopyImg = useMemo(() => canCopyCardImage(), [])

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    toastSeq.current += 1
    const id = toastSeq.current
    setToasts([{ id, message, tone }])
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const commitVault = useCallback(
    (updater: (prev: VaultState) => VaultState, successMsg?: string): boolean => {
      let persisted = true
      setVault((prev) => {
        const next = updater(prev)
        if (!saveVaultState(next)) {
          persisted = false
          return prev
        }
        return next
      })
      if (!persisted) {
        notify('Browser storage unavailable. Changes were not saved.', 'error')
      } else if (successMsg) {
        notify(successMsg, 'success')
      }
      return persisted
    },
    [notify],
  )

  useEffect(() => {
    document.title = VIEW_TITLES[page]
  }, [page])

  useEffect(() => {
    return () => {
      audioRef.current?.dispose()
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const shell = shellRef.current
    if (!shell) return
    if (veiled) {
      shell.setAttribute('inert', '')
    } else {
      shell.removeAttribute('inert')
    }
  }, [veiled])

  const go = useCallback((nextPage: ViewName) => {
    withViewTransition(
      () => {
        setPage(nextPage)
      },
      () => headingRef.current,
    )
  }, [])

  const speakerMessages = useMemo(
    () => all.filter((entry) => entry.name === activeMessage.name),
    [all, activeMessage.name],
  )

  const stepReflection = useCallback(
    (direction: -1 | 1 | 'shuffle') => {
      if (speakerMessages.length <= 1) return
      const currentIdx = Math.max(
        0,
        speakerMessages.findIndex((entry) => entry.id === activeMessage.id),
      )
      let nextIdx = currentIdx
      if (direction === 'shuffle') {
        nextIdx = (currentIdx + 1 + Math.floor(Math.random() * (speakerMessages.length - 1))) % speakerMessages.length
      } else {
        nextIdx = (currentIdx + direction + speakerMessages.length) % speakerMessages.length
      }
      const next = speakerMessages[nextIdx]
      setSelectedId(next.id)
      setLine(excerptForMessage(next))
    },
    [activeMessage.id, speakerMessages],
  )

  // Global keyboard shortcuts: Shift+L toggles Privacy Veil, ArrowLeft/Right steps reflections on Home
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.shiftKey && event.key.toLowerCase() === 'l') {
        const tag = (event.target as HTMLElement | null)?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
        event.preventDefault()
        setVeiled((v) => !v)
        return
      }
      if (veiled || document.querySelector('dialog:modal')) return
      if (page === 'Home' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const tag = (event.target as HTMLElement | null)?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
        event.preventDefault()
        stepReflection(event.key === 'ArrowLeft' ? -1 : 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [page, stepReflection, veiled])

  function getAudioEngine(): AmbientAudioEngine {
    if (!audioRef.current) audioRef.current = new AmbientAudioEngine()
    return audioRef.current
  }

  function toggleAudio() {
    const engine = getAudioEngine()
    if (audioOn) {
      engine.stop()
      setAudioOn(false)
      return
    }
    const ok = engine.start(vault.preferences.soundscape, vault.preferences.volume)
    if (!ok) {
      notify('Ambient audio is unavailable in this browser.', 'error')
      return
    }
    setAudioOn(true)
  }

  function changeSoundscape(soundscape: SoundscapeId) {
    commitVault((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, soundscape },
    }))
    audioRef.current?.switchSoundscape(soundscape)
  }

  function changeVolume(volume: number) {
    commitVault((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, volume },
    }))
    audioRef.current?.setVolume(volume)
  }

  function chooseMessage(message: MemoryMessage, targetView: ViewName = 'Original') {
    if (message.name !== activeMessage.name) {
      setMood(0)
      setFont('Light')
      setLevel(50)
      setAspect('wallpaper')
      setAlign('left')
      setPlacement('top')
      setShowAttribution(false)
      setShowFrame(false)
      setTemplateTitle('')
    }
    setSelectedId(message.id)
    setLine(excerptForMessage(message))
    go(targetView)
  }

  function toggleKept(id: string) {
    const isAlready = vault.keptIds.includes(id)
    commitVault(
      (prev) => ({
        ...prev,
        keptIds: isAlready ? prev.keptIds.filter((item) => item !== id) : [...prev.keptIds, id],
      }),
      isAlready ? 'Removed from Kept.' : 'Saved to Kept.',
    )
  }

  function togglePinnedHome(message: MemoryMessage) {
    const isPinned = vault.pinnedHomeId === message.id
    commitVault(
      (prev) => ({
        ...prev,
        pinnedHomeId: isPinned ? null : message.id,
      }),
      isPinned ? 'Unpinned from Home.' : 'Pinned as opening reflection.',
    )
  }

  function overrideCategory(partId: string, kind: PassageKind) {
    commitVault(
      (prev) => ({
        ...prev,
        categoryOverrides: { ...prev.categoryOverrides, [partId]: kind },
      }),
      `Moved passage to ${kind}.`,
    )
  }

  const libraryItems = useMemo(
    () =>
      speakerMessages.flatMap((message) =>
        parts(message.body, message.id, vault.categoryOverrides).map((part) => ({
          ...part,
          message,
        })),
      ),
    [speakerMessages, vault.categoryOverrides],
  )

  const filteredArchive = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase()
    return speakerMessages.filter((message) => {
      if (archiveKeptOnly && !vault.keptIds.includes(message.id)) return false
      if (!q) return true
      return (
        message.body.toLowerCase().includes(q) ||
        message.date.toLowerCase().includes(q) ||
        message.name.toLowerCase().includes(q)
      )
    })
  }, [archiveKeptOnly, archiveSearch, speakerMessages, vault.keptIds])

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase()
    return libraryItems.filter((item) => {
      const inTab =
        libraryTab === 'Kept' ? vault.keptIds.includes(item.id) : item.kind === libraryTab
      if (!inTab) return false
      if (!q) return true
      return (
        item.p.toLowerCase().includes(q) ||
        item.message.date.toLowerCase().includes(q)
      )
    })
  }, [libraryItems, librarySearch, libraryTab, vault.keptIds])

  const importSummary = useMemo(() => validateImport(rawImport, all), [all, rawImport])
  const sceneFilter = buildSceneFilter(level, mood)
  const moodPreset = LIGHT_MOODS[mood] ?? LIGHT_MOODS[0]
  const isHome = page === 'Home' || page === 'Preview'
  const backTarget: ViewName =
    page === 'Preview' ? 'Studio' : page === 'Original' ? 'Archive' : 'Home'
  const cardAttribution = `${activeMessage.name} · ${activeMessage.date}`
  const homeKept = vault.keptIds.includes(activeMessage.id)

  async function buildCardBlob(): Promise<Blob> {
    return renderCardToBlob({
      line,
      attribution: cardAttribution,
      aspect,
      mood,
      level,
      font,
      align,
      placement,
      showAttribution,
      showFrame,
    })
  }

  async function handleDownload() {
    setExporting(true)
    try {
      const blob = await buildCardBlob()
      downloadCardPng(blob, `First-Light-${aspect}.png`)
      notify(`Downloaded ${CARD_ASPECTS[aspect].label} PNG.`, 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error')
    } finally {
      setExporting(false)
    }
  }

  async function handleCopyCard() {
    setExporting(true)
    try {
      const blob = await buildCardBlob()
      await copyCardToClipboard(blob)
      notify('Card image copied to clipboard.', 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to copy image.', 'error')
    } finally {
      setExporting(false)
    }
  }

  async function handleShareCard() {
    setExporting(true)
    try {
      const blob = await buildCardBlob()
      const shared = await shareCardImage(blob, `First-Light-${aspect}.png`, line)
      if (!shared) {
        downloadCardPng(blob, `First-Light-${aspect}.png`)
        notify('Share unavailable here — PNG downloaded instead.', 'info')
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      notify(err instanceof Error ? err.message : 'Could not share card.', 'error')
    } finally {
      setExporting(false)
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const content = await readFileAsText(file)
      setRawImport(content)
      notify(`Loaded ${file.name}. Review below before importing.`, 'info')
    } catch {
      notify('Could not read the selected file.', 'error')
    }
  }

  function handleSaveTemplate() {
    const cleanTitle = templateTitle.trim()
    if (!cleanTitle) return
    const nextTemplate: CardTemplate = {
      id: `tpl-${Date.now().toString(36)}`,
      title: cleanTitle,
      owner: activeMessage.name,
      level,
      font,
      style: mood,
      aspect,
      align,
      placement,
      showAttribution,
      showFrame,
    }
    if (
      commitVault(
        (prev) => ({ ...prev, templates: [...prev.templates, nextTemplate] }),
        `Saved template "${cleanTitle}" without message text.`,
      )
    ) {
      setTemplateTitle('')
    }
  }

  function applyTemplate(tpl: CardTemplate) {
    setLevel(tpl.level)
    setFont(tpl.font)
    setMood(tpl.style)
    setAspect(tpl.aspect)
    setAlign(tpl.align)
    setPlacement(tpl.placement)
    setShowAttribution(tpl.showAttribution)
    setShowFrame(tpl.showFrame)
    notify(`Applied template "${tpl.title}".`, 'success')
  }

  function handleDeleteConfirmed() {
    if (!confirmDelete) return
    if (confirmDelete.kind === 'message') {
      const targetId = confirmDelete.id
      commitVault(
        (prev) => ({
          ...prev,
          imported: prev.imported.filter((item) => item.id !== targetId),
          keptIds: prev.keptIds.filter((id) => id !== targetId),
          pinnedHomeId: prev.pinnedHomeId === targetId ? null : prev.pinnedHomeId,
        }),
        'Memory deleted.',
      )
      if (selectedId === targetId) {
        setSelectedId(original[2].id)
        setLine(FIRST_REFLECTION)
        if (page === 'Original') go('Archive')
      }
    } else {
      const targetId = confirmDelete.id
      commitVault(
        (prev) => ({
          ...prev,
          templates: prev.templates.filter((tpl) => tpl.id !== targetId),
        }),
        'Template deleted.',
      )
    }
  }

  const ownerTemplates = useMemo(
    () => vault.templates.filter((tpl) => tpl.owner === activeMessage.name),
    [activeMessage.name, vault.templates],
  )

  const navItems: { id: 'Archive' | 'Library' | 'Studio'; icon: typeof Archive }[] = [
    { id: 'Archive', icon: Archive },
    { id: 'Library', icon: BookOpen },
    { id: 'Studio', icon: Layers },
  ]
  const activeNav =
    page === 'Home' || page === 'Original'
      ? 'Archive'
      : page === 'Preview'
        ? 'Studio'
        : page === 'People'
          ? ''
          : page

  return (
    <>
      <div ref={shellRef} className="dawn" data-home={isHome} data-page={page}>
        <a href="#main-content" className="visually-hidden skip-link">
          Skip to main content
        </a>

        <div className="scene" aria-hidden="true">
          <picture>
            <source type="image/avif" srcSet="/dawn.avif" />
            <source type="image/webp" srcSet="/dawn.webp" />
            <img
              src="/dawn.png"
              alt=""
              width={852}
              height={1846}
              fetchPriority="high"
              style={{ filter: sceneFilter }}
            />
          </picture>
          <div
            className="shine"
            style={{
              background: `radial-gradient(circle closest-side, #ffffff 0%, ${moodPreset.glowCore} 16%, ${moodPreset.glowOuter} 42%, rgba(0, 0, 0, 0) 100%)`,
              transform: `translate3d(-50%, ${(53 - level * 0.19).toFixed(2)}%, 0)`,
              opacity: Math.max(0.08, level / 130),
            }}
          />
        </div>
        <div className={isHome ? 'veil' : 'veil dim'} aria-hidden="true" />

        <header className="fl-header">
          <div className="fl-header-left">
            {!isHome && (
              <button
                type="button"
                className="fl-header-back"
                aria-label={`Back to ${backTarget}`}
                onClick={() => go(backTarget)}
              >
                <ChevronLeft size={22} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="fl-speaker-btn"
              onClick={() => go('People')}
              aria-label={`Switch speaker or open vault. Current speaker: ${activeMessage.name}`}
            >
              <span>{activeMessage.name}</span>
              <ChevronDown size={19} aria-hidden="true" />
            </button>
          </div>

          <div className="fl-header-actions">
            <button
              type="button"
              className="fl-icon-btn"
              aria-label="Veil screen (Shift+L)"
              onClick={() => setVeiled(true)}
            >
              <EyeOff size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="fl-icon-btn"
              aria-label={audioOn ? 'Mute ambient soundscape' : 'Play ambient soundscape'}
              aria-pressed={audioOn}
              onClick={toggleAudio}
            >
              {audioOn ? (
                <Volume2 size={18} aria-hidden="true" />
              ) : (
                <VolumeX size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main id="main-content" className={isHome ? 'fl-main-home' : 'body'}>
          {isHome ? (
            <>
              <section className="verse" aria-label="Reflection">
                <div className="verse-meta">
                  <span className="verse-date">{activeMessage.date}</span>
                  <div className="verse-controls">
                    <button
                      type="button"
                      className="fl-icon-btn fl-icon-btn-sm"
                      aria-label="Previous reflection"
                      onClick={() => stepReflection(-1)}
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="fl-icon-btn fl-icon-btn-sm"
                      aria-label="Random reflection"
                      onClick={() => stepReflection('shuffle')}
                    >
                      <Shuffle size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="fl-icon-btn fl-icon-btn-sm"
                      aria-label="Next reflection"
                      onClick={() => stepReflection(1)}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="fl-icon-btn fl-icon-btn-sm"
                      aria-label={homeKept ? 'Remove from Kept' : 'Save to Kept'}
                      aria-pressed={homeKept}
                      onClick={() => toggleKept(activeMessage.id)}
                    >
                      {homeKept ? (
                        <BookmarkCheck size={16} aria-hidden="true" />
                      ) : (
                        <Bookmark size={16} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className={`verse-heading fl-font-${font.toLowerCase()} fl-align-${align}`}
                  data-length={line.length > 85 ? 'long' : line.length > 58 ? 'medium' : 'short'}
                >
                  {line}
                </h1>
              </section>

              <section className="rise" aria-label="Sunrise control">
                <label className="visually-hidden" htmlFor="sunrise-slider">
                  Sunrise light level
                </label>
                <input
                  id="sunrise-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={level}
                  onChange={(event) => setLevel(Number(event.target.value))}
                />
                <p className="rise-caption">Slide to bring up the sun</p>
                <button
                  type="button"
                  className="rise-cta"
                  onClick={() => go(page === 'Preview' ? 'Studio' : 'Original')}
                >
                  <span>
                    {page === 'Preview'
                      ? 'Return to Studio'
                      : activeMessage.id === original[2].id
                        ? 'Read original reflection'
                        : 'Read original message'}
                  </span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </button>
              </section>
            </>
          ) : (
            <div key={`${page}-${libraryTab}`} className="app-screen">
              <article className="fl-article">
                <h1 ref={headingRef} tabIndex={-1} className="fl-page-title">
                  {page === 'Original'
                    ? activeMessage.date
                    : page === 'People'
                      ? 'People & Vault'
                      : page === 'Studio'
                        ? 'Card Studio'
                        : page}
                </h1>

                {page === 'People' && (
                  <div className="fl-stack">
                    <section className="fl-panel" aria-labelledby="speakers-heading">
                      <div className="fl-panel-head">
                        <h2 id="speakers-heading">Collections &amp; speakers</h2>
                        <button
                          type="button"
                          className="fl-btn fl-btn-primary"
                          onClick={() => setComposeOpen(true)}
                        >
                          <PenLine size={15} aria-hidden="true" />
                          Write memory
                        </button>
                      </div>
                      <ul className="fl-list" role="list">
                        {speakers.map((speaker) => {
                          const count = all.filter((entry) => entry.name === speaker).length
                          return (
                            <li key={speaker} className="fl-list-item">
                              <button
                                type="button"
                                className="fl-row-btn"
                                onClick={() => {
                                  const first = all.find((entry) => entry.name === speaker)
                                  if (first) chooseMessage(first, 'Archive')
                                }}
                              >
                                <span className="fl-row-title">{speaker}</span>
                                <span className="fl-row-meta">
                                  {count} {count === 1 ? 'message' : 'messages'}
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </section>

                    <section className="fl-panel" aria-labelledby="import-heading">
                      <h2 id="import-heading">Import WhatsApp messages</h2>
                      <p id="import-hint" className="fl-hint">
                        Paste messages or choose a `.txt` export. Supports both iOS
                        (`[12/19, 08:00] Name: Message`) and Android (`19/12/2026, 08:00 - Name:
                        Message`) formats. Saved in this browser only.
                      </p>
                      <div className="fl-field">
                        <label htmlFor="import-file" className="fl-label">
                          Load WhatsApp export file (optional)
                        </label>
                        <input
                          id="import-file"
                          type="file"
                          accept=".txt,text/plain"
                          onChange={handleImportFile}
                        />
                      </div>
                      <div className="fl-field">
                        <label htmlFor="import-textarea" className="fl-label">
                          Paste exported messages
                        </label>
                        <textarea
                          id="import-textarea"
                          aria-describedby="import-hint"
                          placeholder="[12/19, 08:00] Name: Message"
                          value={rawImport}
                          onChange={(event) => setRawImport(event.target.value)}
                        />
                      </div>
                      {rawImport.trim() && (
                        <p className="fl-hint" role="status">
                          {importSummary.valid
                            ? `${importSummary.fresh.length} new message${importSummary.fresh.length === 1 ? '' : 's'}${importSummary.duplicateCount ? ` · ${importSummary.duplicateCount} duplicate${importSummary.duplicateCount === 1 ? '' : 's'} skipped` : ''}${importSummary.speakers.length ? ` · ${importSummary.speakers.join(', ')}` : ''}`
                            : 'Check the date and speaker format on each line.'}
                        </p>
                      )}
                      <button
                        type="button"
                        className="fl-btn fl-btn-primary"
                        disabled={!importSummary.valid || !importSummary.fresh.length}
                        onClick={() => {
                          if (
                            commitVault(
                              (prev) => ({
                                ...prev,
                                imported: [...prev.imported, ...importSummary.fresh],
                              }),
                              `Imported ${importSummary.fresh.length} message${importSummary.fresh.length === 1 ? '' : 's'}.`,
                            )
                          ) {
                            const firstNew = importSummary.fresh[0]
                            setRawImport('')
                            chooseMessage(firstNew, 'Archive')
                          }
                        }}
                      >
                        <Upload size={15} aria-hidden="true" />
                        Import messages
                      </button>
                    </section>

                    <section className="fl-panel" aria-labelledby="vault-heading">
                      <h2 id="vault-heading">Privacy &amp; recovery vault</h2>
                      <p className="fl-hint">
                        Back up your library with AES-256-GCM encryption or protect this screen with
                        a local Privacy Veil passphrase.
                      </p>
                      <div className="fl-inline-actions">
                        <button
                          type="button"
                          className="fl-btn fl-btn-primary"
                          onClick={() => setVaultDialogOpen(true)}
                        >
                          <ShieldCheck size={16} aria-hidden="true" />
                          Encrypted backup kit
                        </button>
                        <button
                          type="button"
                          className="fl-btn fl-btn-ghost"
                          onClick={() => setLockDialogOpen(true)}
                        >
                          <Lock size={15} aria-hidden="true" />
                          {lockRecord ? 'Manage privacy lock' : 'Enable privacy lock'}
                        </button>
                        <button
                          type="button"
                          className="fl-btn fl-btn-ghost"
                          onClick={() => setVeiled(true)}
                        >
                          <EyeOff size={15} aria-hidden="true" />
                          Veil screen
                        </button>
                      </div>
                    </section>

                    <section className="fl-panel" aria-labelledby="audio-heading">
                      <h2 id="audio-heading">Ambient soundscape</h2>
                      <div className="tabs">
                        {SOUNDSCAPES.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="fl-pill"
                            aria-pressed={vault.preferences.soundscape === item.id}
                            onClick={() => changeSoundscape(item.id)}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                      <div className="fl-field">
                        <label htmlFor="ambient-volume" className="fl-label">
                          Volume ({Math.round(vault.preferences.volume * 100)}%)
                        </label>
                        <input
                          id="ambient-volume"
                          type="range"
                          min={5}
                          max={100}
                          value={Math.round(vault.preferences.volume * 100)}
                          onChange={(event) => changeVolume(Number(event.target.value) / 100)}
                        />
                      </div>
                    </section>

                    <Install />
                  </div>
                )}

                {page === 'Archive' && (
                  <div className="fl-stack">
                    <div className="fl-toolbar">
                      <div className="fl-search-wrap">
                        <label htmlFor="archive-search" className="visually-hidden">
                          Search archive
                        </label>
                        <Search size={16} className="fl-search-icon" aria-hidden="true" />
                        <input
                          id="archive-search"
                          type="search"
                          placeholder="Search memories or dates…"
                          value={archiveSearch}
                          onChange={(event) => setArchiveSearch(event.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="fl-pill"
                        aria-pressed={archiveKeptOnly}
                        onClick={() => setArchiveKeptOnly((v) => !v)}
                      >
                        <Bookmark size={14} aria-hidden="true" /> Kept
                      </button>
                    </div>

                    <div className="fl-inline-actions">
                      <button
                        type="button"
                        className="fl-btn fl-btn-primary"
                        onClick={() => setComposeOpen(true)}
                      >
                        <PenLine size={15} aria-hidden="true" /> Write memory
                      </button>
                      <button
                        type="button"
                        className="fl-btn fl-btn-ghost"
                        onClick={() => go('People')}
                      >
                        <Upload size={15} aria-hidden="true" /> Import messages
                      </button>
                    </div>

                    <p className="fl-hint" role="status">
                      Showing {filteredArchive.length} of {speakerMessages.length} memories for{' '}
                      {activeMessage.name}.
                    </p>

                    {filteredArchive.length === 0 ? (
                      <p className="fl-empty">No matching memories yet. Clear your filter or write a new memory.</p>
                    ) : (
                      <ul className="fl-list" role="list">
                        {filteredArchive.map((item) => {
                          const kept = vault.keptIds.includes(item.id)
                          const pinned = vault.pinnedHomeId === item.id
                          return (
                            <li key={item.id} className="fl-list-item fl-archive-row">
                              <button
                                type="button"
                                className="fl-row-btn"
                                onClick={() => chooseMessage(item, 'Original')}
                              >
                                <small className="fl-meta-gold">
                                  {item.date}
                                  {item.source === 'composed' ? ' · Written' : ''}
                                  {pinned ? ' · Pinned to Home' : ''}
                                </small>
                                <span className="fl-row-excerpt">{item.body.split('\n')[0]}</span>
                              </button>
                              <div className="fl-row-actions">
                                <button
                                  type="button"
                                  className="fl-icon-btn fl-icon-btn-sm"
                                  aria-label={kept ? 'Remove bookmark' : 'Bookmark memory'}
                                  aria-pressed={kept}
                                  onClick={() => toggleKept(item.id)}
                                >
                                  {kept ? (
                                    <BookmarkCheck size={16} aria-hidden="true" />
                                  ) : (
                                    <Bookmark size={16} aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  className="fl-icon-btn fl-icon-btn-sm"
                                  aria-label={pinned ? 'Unpin from Home' : 'Pin to Home'}
                                  aria-pressed={pinned}
                                  onClick={() => togglePinnedHome(item)}
                                >
                                  <Pin size={15} aria-hidden="true" />
                                </button>
                                {item.source !== 'seed' && (
                                  <button
                                    type="button"
                                    className="fl-icon-btn fl-icon-btn-sm fl-icon-danger"
                                    aria-label="Delete memory"
                                    onClick={() =>
                                      setConfirmDelete({
                                        kind: 'message',
                                        id: item.id,
                                        label: item.body.split('\n')[0].slice(0, 60),
                                      })
                                    }
                                  >
                                    <Trash2 size={15} aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {page === 'Original' && (
                  <div className="fl-stack">
                    <p className="fl-meta-gold">
                      {activeMessage.name} ·{' '}
                      {activeMessage.source === 'composed'
                        ? 'Private written memory'
                        : 'Original message'}
                    </p>
                    <div className="fl-panel">
                      <p className="original">{activeMessage.body}</p>
                    </div>
                    <div className="fl-inline-actions">
                      <button
                        type="button"
                        className="fl-btn fl-btn-primary"
                        onClick={() => go('Studio')}
                      >
                        <Layers size={15} aria-hidden="true" /> Make a card
                      </button>
                      <button
                        type="button"
                        className="fl-btn fl-btn-ghost"
                        onClick={() => toggleKept(activeMessage.id)}
                      >
                        {vault.keptIds.includes(activeMessage.id) ? (
                          <BookmarkCheck size={15} aria-hidden="true" />
                        ) : (
                          <Bookmark size={15} aria-hidden="true" />
                        )}
                        {vault.keptIds.includes(activeMessage.id) ? 'Kept' : 'Keep'}
                      </button>
                      <button
                        type="button"
                        className="fl-btn fl-btn-ghost"
                        onClick={() => togglePinnedHome(activeMessage)}
                      >
                        <Pin size={15} aria-hidden="true" />
                        {vault.pinnedHomeId === activeMessage.id ? 'Unpin Home' : 'Pin to Home'}
                      </button>
                      <button
                        type="button"
                        className="fl-btn fl-btn-ghost"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(activeMessage.body)
                            notify('Message text copied.', 'success')
                          } catch {
                            notify('Clipboard copy unavailable.', 'error')
                          }
                        }}
                      >
                        <Copy size={15} aria-hidden="true" /> Copy text
                      </button>
                    </div>
                  </div>
                )}

                {page === 'Library' && (
                  <div className="fl-stack">
                    <div className="tabs" role="group" aria-label="Library categories">
                      {LIBRARY_TABS.map((tabName) => {
                        const count =
                          tabName === 'Kept'
                            ? libraryItems.filter((item) => vault.keptIds.includes(item.id)).length
                            : libraryItems.filter((item) => item.kind === tabName).length
                        return (
                          <button
                            key={tabName}
                            type="button"
                            className="fl-pill"
                            aria-pressed={libraryTab === tabName}
                            onClick={() => setLibraryTab(tabName)}
                          >
                            {tabName} · {count}
                          </button>
                        )
                      })}
                    </div>

                    <div className="fl-search-wrap">
                      <label htmlFor="library-search" className="visually-hidden">
                        Search library passages
                      </label>
                      <Search size={16} className="fl-search-icon" aria-hidden="true" />
                      <input
                        id="library-search"
                        type="search"
                        placeholder={`Search ${libraryTab.toLowerCase()}…`}
                        value={librarySearch}
                        onChange={(event) => setLibrarySearch(event.target.value)}
                      />
                    </div>

                    {filteredLibrary.length === 0 ? (
                      <p className="fl-empty">
                        No passages in {libraryTab} yet. Bookmark lines or switch category tags on
                        any passage.
                      </p>
                    ) : (
                      <ul className="fl-list" role="list">
                        {filteredLibrary.map((item) => {
                          const kept = vault.keptIds.includes(item.id)
                          return (
                            <li key={item.id} className="fl-list-item fl-panel fl-library-card">
                              <button
                                type="button"
                                className="fl-row-btn"
                                onClick={() => chooseMessage(item.message, 'Original')}
                              >
                                <small className="fl-meta-gold">{item.message.date} ↗</small>
                                <span className="fl-row-excerpt">{item.p}</span>
                              </button>
                              <div className="fl-library-actions">
                                <button
                                  type="button"
                                  className="fl-pill"
                                  aria-pressed={kept}
                                  onClick={() => toggleKept(item.id)}
                                >
                                  {kept ? (
                                    <BookmarkCheck size={14} aria-hidden="true" />
                                  ) : (
                                    <Bookmark size={14} aria-hidden="true" />
                                  )}
                                  {kept ? 'Kept' : 'Keep'}
                                </button>
                                <label className="visually-hidden" htmlFor={`cat-${item.id}`}>
                                  Category for passage
                                </label>
                                <select
                                  id={`cat-${item.id}`}
                                  className="fl-select-compact"
                                  value={item.kind}
                                  onChange={(event) =>
                                    overrideCategory(item.id, event.target.value as PassageKind)
                                  }
                                >
                                  {PASSAGE_KINDS.map((kind) => (
                                    <option key={kind} value={kind}>
                                      {kind}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="fl-pill fl-pill-accent"
                                  onClick={() => {
                                    setSelectedId(item.message.id)
                                    setLine(item.p)
                                    go('Studio')
                                  }}
                                >
                                  Use in Studio →
                                </button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {page === 'Studio' && (
                  <div className="fl-studio-grid">
                    <div className="fl-studio-stage">
                      <StudioPreview
                        line={line}
                        attribution={cardAttribution}
                        aspect={aspect}
                        mood={mood}
                        level={level}
                        font={font}
                        align={align}
                        placement={placement}
                        showAttribution={showAttribution}
                        showFrame={showFrame}
                      />
                    </div>

                    <div className="fl-stack fl-studio-controls">
                      <section className="fl-panel">
                        <div className="fl-field">
                          <label htmlFor="studio-copy" className="fl-label">
                            Card copy ({line.trim().length} chars)
                          </label>
                          <textarea
                            id="studio-copy"
                            value={line}
                            onChange={(event) => setLine(event.target.value)}
                            placeholder="Enter a reflection or choose a passage below…"
                          />
                        </div>
                        <div className="tabs">
                          {parts(activeMessage.body, activeMessage.id).map((part) => (
                            <button
                              key={part.id}
                              type="button"
                              className="fl-pill"
                              onClick={() => setLine(part.p)}
                            >
                              {part.p.slice(0, 22)}
                              {part.p.length > 22 ? '…' : ''}
                            </button>
                          ))}
                        </div>
                      </section>

                      <section className="fl-panel" aria-labelledby="studio-format-heading">
                        <h2 id="studio-format-heading">Format &amp; light</h2>

                        <div className="fl-control-group">
                          <span className="fl-label">Aspect ratio</span>
                          <div className="tabs">
                            {CARD_ASPECT_LIST.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                className="fl-pill"
                                aria-pressed={aspect === preset.id}
                                onClick={() => setAspect(preset.id)}
                              >
                                {preset.label} · {preset.ratioLabel}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="fl-control-group">
                          <span className="fl-label">Mood</span>
                          <div className="tabs">
                            {LIGHT_MOODS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                className="fl-pill"
                                aria-pressed={mood === preset.id}
                                onClick={() => setMood(preset.id)}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="fl-control-group">
                          <span className="fl-label">Typography &amp; layout</span>
                          <div className="tabs">
                            {FONT_OPTIONS.map((f) => (
                              <button
                                key={f}
                                type="button"
                                className="fl-pill"
                                aria-pressed={font === f}
                                onClick={() => setFont(f)}
                              >
                                {f}
                              </button>
                            ))}
                            {(['left', 'center'] as CardAlign[]).map((val) => (
                              <button
                                key={val}
                                type="button"
                                className="fl-pill"
                                aria-pressed={align === val}
                                onClick={() => setAlign(val)}
                              >
                                {val === 'left' ? 'Left align' : 'Centered'}
                              </button>
                            ))}
                            {(['top', 'center', 'bottom'] as CardPlacement[]).map((val) => (
                              <button
                                key={val}
                                type="button"
                                className="fl-pill"
                                aria-pressed={placement === val}
                                onClick={() => setPlacement(val)}
                              >
                                {val === 'top' ? 'Upper' : val === 'center' ? 'Middle' : 'Lower'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="fl-checks-row">
                          <label className="fl-check">
                            <input
                              type="checkbox"
                              checked={showAttribution}
                              onChange={(event) => setShowAttribution(event.target.checked)}
                            />
                            <span>Show speaker &amp; date</span>
                          </label>
                          <label className="fl-check">
                            <input
                              type="checkbox"
                              checked={showFrame}
                              onChange={(event) => setShowFrame(event.target.checked)}
                            />
                            <span>Fine hairline frame</span>
                          </label>
                        </div>

                        <div className="fl-field">
                          <label htmlFor="studio-light-level" className="fl-label">
                            Sunrise elevation ({level}%)
                          </label>
                          <input
                            id="studio-light-level"
                            aria-label="Light level"
                            data-scroll-drag="ignore"
                            type="range"
                            min={0}
                            max={100}
                            value={level}
                            onChange={(event) => setLevel(Number(event.target.value))}
                          />
                        </div>

                        <div className="fl-inline-actions">
                          <button
                            type="button"
                            className="fl-btn fl-btn-ghost"
                            disabled={!line.trim()}
                            onClick={() => go('Preview')}
                          >
                            Preview fullscreen ↗
                          </button>
                          <button
                            type="button"
                            className="fl-btn fl-btn-primary"
                            disabled={!line.trim() || exporting}
                            onClick={handleDownload}
                          >
                            <Download size={15} aria-hidden="true" />
                            {exporting ? 'Rendering…' : 'Download PNG'}
                          </button>
                          {canCopyImg && (
                            <button
                              type="button"
                              className="fl-btn fl-btn-ghost"
                              disabled={!line.trim() || exporting}
                              onClick={handleCopyCard}
                            >
                              <Copy size={15} aria-hidden="true" /> Copy image
                            </button>
                          )}
                          {canShare && (
                            <button
                              type="button"
                              className="fl-btn fl-btn-ghost"
                              disabled={!line.trim() || exporting}
                              onClick={handleShareCard}
                            >
                              <Share2 size={15} aria-hidden="true" /> Share
                            </button>
                          )}
                        </div>
                      </section>

                      <section className="fl-panel" aria-labelledby="templates-heading">
                        <h2 id="templates-heading">Reusable designs</h2>
                        <p className="fl-hint">
                          Saves light, format, and typography only — never message text.
                        </p>
                        <div className="fl-template-form">
                          <label htmlFor="template-name" className="visually-hidden">
                            Template name
                          </label>
                          <input
                            id="template-name"
                            placeholder="Template name"
                            value={templateTitle}
                            onChange={(event) => setTemplateTitle(event.target.value)}
                          />
                          <button
                            type="button"
                            className="fl-btn fl-btn-primary"
                            disabled={!templateTitle.trim()}
                            onClick={handleSaveTemplate}
                          >
                            Save template
                          </button>
                        </div>
                        {ownerTemplates.length > 0 && (
                          <ul className="fl-list" role="list">
                            {ownerTemplates.map((tpl) => (
                              <li key={tpl.id} className="fl-template-item">
                                <button
                                  type="button"
                                  className="fl-row-btn"
                                  onClick={() => applyTemplate(tpl)}
                                >
                                  <span className="fl-row-title">Apply {tpl.title}</span>
                                  <span className="fl-row-meta">
                                    {CARD_ASPECTS[tpl.aspect].label} ·{' '}
                                    {LIGHT_MOODS[tpl.style]?.label ?? 'Sunrise'} · {tpl.font}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  className="fl-icon-btn fl-icon-btn-sm fl-icon-danger"
                                  aria-label={`Delete template ${tpl.title}`}
                                  onClick={() =>
                                    setConfirmDelete({
                                      kind: 'template',
                                      id: tpl.id,
                                      label: tpl.title,
                                    })
                                  }
                                >
                                  <Trash2 size={15} aria-hidden="true" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    </div>
                  </div>
                )}
              </article>
            </div>
          )}
        </main>

        <nav className="fl-nav" aria-label="Primary">
          {navItems.map(({ id, icon: Icon }) => {
            const current = activeNav === id
            return (
              <button
                key={id}
                type="button"
                aria-current={current ? 'page' : undefined}
                onClick={() => go(id)}
              >
                <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                <span>{id}</span>
              </button>
            )
          })}
        </nav>
      </div>

      <PrivacyVeil
        open={veiled}
        lockRecord={lockRecord}
        onUnlock={() => setVeiled(false)}
      />

      <ComposeMemoryDialog
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        speakers={speakers}
        defaultSpeaker={activeMessage.name}
        onSave={(created) => {
          if (
            commitVault(
              (prev) => ({ ...prev, imported: [...prev.imported, created] }),
              'Memory saved privately on this device.',
            )
          ) {
            chooseMessage(created, 'Original')
          }
        }}
      />

      <EncryptedVaultDialog
        open={vaultDialogOpen}
        onClose={() => setVaultDialogOpen(false)}
        vaultState={vault}
        onRestore={(decrypted, mode) => {
          if (
            commitVault(
              (prev) => mergeRestoredVault(prev, decrypted, mode),
              mode === 'replace'
                ? 'Encrypted backup restored (replaced local library).'
                : 'Encrypted backup merged into local library.',
            )
          ) {
            go('Archive')
          }
        }}
        onNotify={notify}
      />

      <PrivacyLockDialog
        open={lockDialogOpen}
        onClose={() => setLockDialogOpen(false)}
        lockRecord={lockRecord}
        onChangeLock={(next) => {
          if (saveLockRecord(next)) {
            setLockRecord(next)
            notify(next ? 'Privacy lock enabled on this device.' : 'Privacy lock removed.', 'success')
          } else {
            notify('Could not update privacy lock in storage.', 'error')
          }
        }}
      />

      <ConfirmDeleteDialog
        open={confirmDelete !== null}
        title={confirmDelete?.kind === 'template' ? 'Delete template?' : 'Delete memory?'}
        description={
          confirmDelete
            ? `Remove "${confirmDelete.label}" from this browser profile? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDeleteConfirmed}
      />

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}
