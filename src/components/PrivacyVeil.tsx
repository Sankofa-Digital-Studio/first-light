import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Eye, Lock } from 'lucide-react'
import { verifyPassphrase, type VaultLockRecord } from '../lib/vaultCrypto'

export interface PrivacyVeilProps {
  open: boolean
  lockRecord: VaultLockRecord | null
  onUnlock: () => void
}

export function PrivacyVeil({ open, lockRecord, onUnlock }: PrivacyVeilProps) {
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) {
      setPassphrase('')
      setError('')
      setChecking(false)
      return
    }
    const timer = window.setTimeout(() => {
      if (lockRecord) inputRef.current?.focus()
      else buttonRef.current?.focus()
    }, 40)
    return () => window.clearTimeout(timer)
  }, [lockRecord, open])

  if (!open) return null

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!lockRecord) {
      onUnlock()
      return
    }
    setChecking(true)
    setError('')
    const ok = await verifyPassphrase(passphrase, lockRecord)
    setChecking(false)
    if (ok) {
      setPassphrase('')
      onUnlock()
    } else {
      setError('Passphrase did not match. Try again.')
      inputRef.current?.focus()
    }
  }

  return (
    <div className="fl-veil" role="region" aria-label="Privacy Veil">
      <div className="fl-veil-bg" aria-hidden="true">
        <picture>
          <source type="image/avif" srcSet="/dawn.avif" />
          <source type="image/webp" srcSet="/dawn.webp" />
          <img src="/dawn.png" alt="" width={852} height={1846} />
        </picture>
        <div className="fl-veil-scrim" />
      </div>

      <div className="fl-veil-card">
        <div className="fl-veil-mark" aria-hidden="true">
          {lockRecord ? <Lock size={24} strokeWidth={1.6} /> : <Eye size={24} strokeWidth={1.6} />}
        </div>
        <h1 className="fl-veil-title">First Light is veiled</h1>
        <p className="fl-veil-copy">
          {lockRecord
            ? 'Your private memories are concealed on this screen. Enter your local passphrase to return.'
            : 'Personal copy is concealed while you step away. Tap below when you are ready to return.'}
        </p>

        {lockRecord ? (
          <form onSubmit={handleSubmit} className="fl-veil-form" noValidate>
            <label htmlFor="veil-passphrase" className="fl-label">
              Local passphrase
            </label>
            <input
              ref={inputRef}
              id="veil-passphrase"
              type="password"
              autoComplete="current-password"
              value={passphrase}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={error ? 'veil-error' : undefined}
              onChange={(event) => {
                setPassphrase(event.target.value)
                if (error) setError('')
              }}
            />
            {error && (
              <p id="veil-error" className="fl-field-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="fl-btn fl-btn-primary"
              disabled={checking || !passphrase}
            >
              {checking ? 'Checking…' : 'Unlock First Light'}
            </button>
          </form>
        ) : (
          <button
            ref={buttonRef}
            type="button"
            className="fl-btn fl-btn-primary"
            onClick={onUnlock}
          >
            Return to First Light
          </button>
        )}
      </div>
    </div>
  )
}
