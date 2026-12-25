import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Download, KeyRound, Lock, ShieldCheck, Upload } from 'lucide-react'
import { NativeDialog } from './NativeDialog'
import { createComposedMessage, parts, type MemoryMessage } from '../messages'
import {
  MIN_PASSPHRASE_LENGTH,
  createPassphraseVerifier,
  decryptVaultBackup,
  encryptVaultBackup,
  verifyPassphrase,
  type VaultLockRecord,
} from '../lib/vaultCrypto'
import type { VaultState } from '../lib/storage'

export interface ComposeMemoryDialogProps {
  open: boolean
  onClose: () => void
  speakers: string[]
  defaultSpeaker: string
  onSave: (message: MemoryMessage) => void
}

export function ComposeMemoryDialog({
  open,
  onClose,
  speakers,
  defaultSpeaker,
  onSave,
}: ComposeMemoryDialogProps) {
  const [speaker, setSpeaker] = useState(defaultSpeaker)
  const [dateLabel, setDateLabel] = useState('')
  const [body, setBody] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setSpeaker(defaultSpeaker)
      setDateLabel('')
      setBody('')
      setTouched(false)
    }
  }, [defaultSpeaker, open])

  const previewParts = body.trim() ? parts(body, 'preview') : []
  const bodyError = touched && !body.trim() ? 'Write a message or reflection to save.' : ''

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setTouched(true)
    if (!body.trim()) return
    const created = createComposedMessage({ name: speaker, dateLabel, body })
    onSave(created)
    onClose()
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Write a memory"
      subtitle="Saved privately in this browser profile only."
      dismissMode="any"
    >
      <form onSubmit={handleSubmit} className="fl-form" noValidate>
        <div className="fl-field">
          <label htmlFor="compose-speaker" className="fl-label">
            Speaker or collection name
          </label>
          <input
            id="compose-speaker"
            list="compose-speakers-list"
            value={speaker}
            onChange={(event) => setSpeaker(event.target.value)}
            placeholder="e.g. River"
          />
          <datalist id="compose-speakers-list">
            {speakers.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>

        <div className="fl-field">
          <label htmlFor="compose-date" className="fl-label">
            Date label (optional)
          </label>
          <span id="compose-date-hint" className="fl-hint">
            Leave blank to use today’s date and time.
          </span>
          <input
            id="compose-date"
            aria-describedby="compose-date-hint"
            value={dateLabel}
            onChange={(event) => setDateLabel(event.target.value)}
            placeholder="e.g. 25 Dec 2026 · Dawn"
          />
        </div>

        <div className="fl-field">
          <label htmlFor="compose-body" className="fl-label">
            Memory or reflection
          </label>
          <textarea
            id="compose-body"
            rows={5}
            required
            aria-invalid={bodyError ? 'true' : undefined}
            aria-describedby={bodyError ? 'compose-body-error' : 'compose-body-hint'}
            value={body}
            onBlur={() => setTouched(true)}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Start with 'I pray...' to classify as a Prayer, or write freely."
          />
          <span id="compose-body-hint" className="fl-hint">
            {previewParts.length > 0
              ? `Detected: ${Array.from(new Set(previewParts.map((p) => p.kind))).join(', ')}`
              : 'Blank lines create separate passages in your Library.'}
          </span>
          {bodyError && (
            <p id="compose-body-error" className="fl-field-error" role="alert">
              {bodyError}
            </p>
          )}
        </div>

        <div className="fl-dialog-actions">
          <button type="button" className="fl-btn fl-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="fl-btn fl-btn-primary">
            Save memory
          </button>
        </div>
      </form>
    </NativeDialog>
  )
}

export interface EncryptedVaultDialogProps {
  open: boolean
  onClose: () => void
  vaultState: VaultState
  onRestore: (decrypted: unknown, mode: 'merge' | 'replace') => void
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void
}

export function EncryptedVaultDialog({
  open,
  onClose,
  vaultState,
  onRestore,
  onNotify,
}: EncryptedVaultDialogProps) {
  const [tab, setTab] = useState<'export' | 'restore'>('export')
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [touched, setTouched] = useState(false)
  const [restorePass, setRestorePass] = useState('')
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge')
  const [fileText, setFileText] = useState('')
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setPass('')
      setConfirm('')
      setTouched(false)
      setRestorePass('')
      setFileText('')
      setFileName('')
      setError('')
      setBusy(false)
    }
  }, [open])

  const passInvalid =
    touched && pass.length > 0 && pass.length < MIN_PASSPHRASE_LENGTH
      ? `Use at least ${MIN_PASSPHRASE_LENGTH} characters.`
      : ''
  const mismatch =
    touched && confirm.length > 0 && pass !== confirm ? 'Passphrases do not match.' : ''

  async function handleExport(event: FormEvent) {
    event.preventDefault()
    setTouched(true)
    setError('')
    if (pass.length < MIN_PASSPHRASE_LENGTH) {
      setError(`Use at least ${MIN_PASSPHRASE_LENGTH} characters for your recovery passphrase.`)
      return
    }
    if (pass !== confirm) {
      setError('Passphrases do not match.')
      return
    }
    setBusy(true)
    try {
      const envelope = await encryptVaultBackup(vaultState, pass)
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const stamp = new Date().toISOString().slice(0, 10)
      const a = document.createElement('a')
      a.href = url
      a.download = `first-light-vault-${stamp}.firstlight.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      onNotify('Encrypted recovery kit downloaded.', 'success')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encryption failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setError('')
    if (!file) return
    setFileName(file.name)
    try {
      setFileText(await file.text())
    } catch {
      setError('Could not read the selected file.')
    }
  }

  async function handleRestore(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!fileText) {
      setError('Choose a .firstlight.json recovery kit first.')
      return
    }
    if (!restorePass) {
      setError('Enter the passphrase used when creating this kit.')
      return
    }
    setBusy(true)
    try {
      let envelope: unknown
      try {
        envelope = JSON.parse(fileText)
      } catch {
        throw new Error('Selected file is not valid JSON.')
      }
      const decrypted = await decryptVaultBackup(envelope, restorePass)
      onRestore(decrypted, restoreMode)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Encrypted recovery kit"
      subtitle="PBKDF2-SHA256 (600,000 iterations) + AES-256-GCM authenticated encryption, computed locally."
      dismissMode="any"
    >
      <div className="tabs fl-dialog-tabs" role="group" aria-label="Recovery kit mode">
        <button
          type="button"
          aria-pressed={tab === 'export'}
          onClick={() => {
            setTab('export')
            setError('')
          }}
        >
          <Download size={15} aria-hidden="true" /> Export kit
        </button>
        <button
          type="button"
          aria-pressed={tab === 'restore'}
          onClick={() => {
            setTab('restore')
            setError('')
          }}
        >
          <Upload size={15} aria-hidden="true" /> Restore kit
        </button>
      </div>

      {tab === 'export' ? (
        <form onSubmit={handleExport} className="fl-form" noValidate>
          <p className="fl-hint">
            Includes {vaultState.imported.length} saved memories, {vaultState.keptIds.length} kept
            bookmarks, and {vaultState.templates.length} design templates (without text). Store your
            passphrase separately—lost passphrases cannot be recovered.
          </p>
          <div className="fl-field">
            <label htmlFor="vault-export-pass" className="fl-label">
              Recovery passphrase
            </label>
            <input
              id="vault-export-pass"
              type="password"
              autoComplete="new-password"
              value={pass}
              onBlur={() => setTouched(true)}
              aria-invalid={passInvalid ? 'true' : undefined}
              aria-describedby={passInvalid ? 'vault-export-pass-err' : undefined}
              onChange={(event) => {
                setPass(event.target.value)
                if (error) setError('')
              }}
            />
            {passInvalid && (
              <p id="vault-export-pass-err" className="fl-field-error">
                {passInvalid}
              </p>
            )}
          </div>
          <div className="fl-field">
            <label htmlFor="vault-export-confirm" className="fl-label">
              Confirm passphrase
            </label>
            <input
              id="vault-export-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onBlur={() => setTouched(true)}
              aria-invalid={mismatch ? 'true' : undefined}
              aria-describedby={mismatch ? 'vault-export-confirm-err' : undefined}
              onChange={(event) => {
                setConfirm(event.target.value)
                if (error) setError('')
              }}
            />
            {mismatch && (
              <p id="vault-export-confirm-err" className="fl-field-error">
                {mismatch}
              </p>
            )}
          </div>
          {error && (
            <p className="fl-field-error" role="alert">
              {error}
            </p>
          )}
          <div className="fl-dialog-actions">
            <button type="button" className="fl-btn fl-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="fl-btn fl-btn-primary" disabled={busy}>
              <ShieldCheck size={16} aria-hidden="true" />
              {busy ? 'Encrypting…' : 'Download encrypted kit'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleRestore} className="fl-form" noValidate>
          <div className="fl-field">
            <label htmlFor="vault-restore-file" className="fl-label">
              Recovery kit file (.firstlight.json)
            </label>
            <input
              id="vault-restore-file"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
            />
            {fileName && <span className="fl-hint">Selected: {fileName}</span>}
          </div>
          <div className="fl-field">
            <label htmlFor="vault-restore-pass" className="fl-label">
              Passphrase
            </label>
            <input
              id="vault-restore-pass"
              type="password"
              autoComplete="current-password"
              value={restorePass}
              onChange={(event) => {
                setRestorePass(event.target.value)
                if (error) setError('')
              }}
            />
          </div>
          <fieldset className="fl-fieldset">
            <legend className="fl-label">Restore mode</legend>
            <div className="tabs">
              <label className="fl-check">
                <input
                  type="radio"
                  name="restore-mode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                />
                <span>Merge with current library</span>
              </label>
              <label className="fl-check">
                <input
                  type="radio"
                  name="restore-mode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                />
                <span>Replace local library</span>
              </label>
            </div>
          </fieldset>
          {error && (
            <p className="fl-field-error" role="alert">
              {error}
            </p>
          )}
          <div className="fl-dialog-actions">
            <button type="button" className="fl-btn fl-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="fl-btn fl-btn-primary" disabled={busy}>
              <KeyRound size={16} aria-hidden="true" />
              {busy ? 'Decrypting…' : 'Restore backup'}
            </button>
          </div>
        </form>
      )}
    </NativeDialog>
  )
}

export interface PrivacyLockDialogProps {
  open: boolean
  onClose: () => void
  lockRecord: VaultLockRecord | null
  onChangeLock: (next: VaultLockRecord | null) => void
}

export function PrivacyLockDialog({
  open,
  onClose,
  lockRecord,
  onChangeLock,
}: PrivacyLockDialogProps) {
  const [currentPass, setCurrentPass] = useState('')
  const [nextPass, setNextPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setCurrentPass('')
      setNextPass('')
      setConfirmPass('')
      setError('')
      setBusy(false)
    }
  }, [open])

  async function handleSet(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (lockRecord) {
      setBusy(true)
      const ok = await verifyPassphrase(currentPass, lockRecord)
      setBusy(false)
      if (!ok) {
        setError('Current passphrase did not match.')
        return
      }
    }
    if (nextPass.length < MIN_PASSPHRASE_LENGTH) {
      setError(`Choose a passphrase with at least ${MIN_PASSPHRASE_LENGTH} characters.`)
      return
    }
    if (nextPass !== confirmPass) {
      setError('New passphrases do not match.')
      return
    }
    setBusy(true)
    try {
      const verifier = await createPassphraseVerifier(nextPass)
      onChangeLock(verifier)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save lock.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove() {
    if (!lockRecord) return
    setError('')
    setBusy(true)
    const ok = await verifyPassphrase(currentPass, lockRecord)
    setBusy(false)
    if (!ok) {
      setError('Enter your current passphrase to remove the lock.')
      return
    }
    onChangeLock(null)
    onClose()
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={lockRecord ? 'Update privacy lock' : 'Enable privacy lock'}
      subtitle="Protects the Privacy Veil screen on this device profile. Local browser storage itself remains readable by profile tools."
      dismissMode="any"
    >
      <form onSubmit={handleSet} className="fl-form" noValidate>
        {lockRecord && (
          <div className="fl-field">
            <label htmlFor="lock-current" className="fl-label">
              Current passphrase
            </label>
            <input
              id="lock-current"
              type="password"
              autoComplete="current-password"
              value={currentPass}
              onChange={(event) => {
                setCurrentPass(event.target.value)
                if (error) setError('')
              }}
            />
          </div>
        )}
        <div className="fl-field">
          <label htmlFor="lock-next" className="fl-label">
            {lockRecord ? 'New passphrase' : 'Passphrase'}
          </label>
          <input
            id="lock-next"
            type="password"
            autoComplete="new-password"
            value={nextPass}
            onChange={(event) => {
              setNextPass(event.target.value)
              if (error) setError('')
            }}
          />
        </div>
        <div className="fl-field">
          <label htmlFor="lock-confirm" className="fl-label">
            Confirm passphrase
          </label>
          <input
            id="lock-confirm"
            type="password"
            autoComplete="new-password"
            value={confirmPass}
            onChange={(event) => {
              setConfirmPass(event.target.value)
              if (error) setError('')
            }}
          />
        </div>
        {error && (
          <p className="fl-field-error" role="alert">
            {error}
          </p>
        )}
        <div className="fl-dialog-actions">
          {lockRecord && (
            <button
              type="button"
              className="fl-btn fl-btn-danger"
              disabled={busy}
              onClick={handleRemove}
            >
              Remove lock
            </button>
          )}
          <button type="button" className="fl-btn fl-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="fl-btn fl-btn-primary" disabled={busy}>
            <Lock size={15} aria-hidden="true" />
            {busy ? 'Saving…' : lockRecord ? 'Update lock' : 'Enable lock'}
          </button>
        </div>
      </form>
    </NativeDialog>
  )
}

export interface ConfirmDeleteDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmDeleteDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => cancelRef.current?.focus(), 30)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  return (
    <NativeDialog
      open={open}
      onClose={onCancel}
      title={title}
      subtitle={description}
      dismissMode="closerequest"
    >
      <div className="fl-dialog-actions fl-dialog-actions-end">
        <button
          type="button"
          className="fl-btn fl-btn-danger"
          onClick={() => {
            onConfirm()
            onCancel()
          }}
        >
          {confirmLabel}
        </button>
        <button
          ref={cancelRef}
          type="button"
          className="fl-btn fl-btn-primary"
          autoFocus
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </NativeDialog>
  )
}
