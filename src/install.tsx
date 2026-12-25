import { useEffect, useState } from 'react'
import { CheckCircle2, Download, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react'

type InstallPromptEvent = Event & { prompt: () => Promise<void> }

let deferredPrompt: InstallPromptEvent | undefined
let swStatus = 'Preparing offline access…'
let swReady = false
let waitingWorker: ServiceWorker | null = null
let updateAvailable = false
let reloadingForUpdate = false

function emitStatus() {
  window.dispatchEvent(new Event('light-status'))
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as InstallPromptEvent
    emitStatus()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = undefined
    emitStatus()
  })
}

const portable = typeof location !== 'undefined' && location.protocol === 'file:'
const isDevResponsive =
  typeof document !== 'undefined' &&
  Boolean(document.querySelector('script[src="/src/responsive.tsx"]'))

if (typeof window !== 'undefined') {
  if (portable) {
    swStatus = 'Offline file · No server required'
    swReady = true
  } else if ('serviceWorker' in navigator && !isDevResponsive) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadingForUpdate) {
        reloadingForUpdate = false
        window.location.reload()
      }
    })

    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        if (registration.waiting) {
          waitingWorker = registration.waiting
          updateAvailable = true
          swStatus = 'Update ready on this device'
          swReady = true
          emitStatus()
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing
          if (!worker) return
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorker = worker
              updateAvailable = true
              swStatus = 'Update ready on this device'
              emitStatus()
            }
          })
        })
        return navigator.serviceWorker.ready
      })
      .then(() => {
        if (!updateAvailable) {
          swStatus = 'Ready offline on this device'
        }
        swReady = true
        emitStatus()
      })
      .catch(() => {
        swStatus = 'Offline setup failed. Reconnect and reload.'
        swReady = false
        emitStatus()
      })
  } else {
    swStatus = 'Offline caching activates in production builds.'
    swReady = false
  }
}

export const standalone =
  portable ||
  (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches) ||
  (typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone))

function applyServiceWorkerUpdate() {
  if (!waitingWorker) return
  reloadingForUpdate = true
  waitingWorker.postMessage({ type: 'SKIP_WAITING' })
}

export function Install() {
  const [, refresh] = useState(0)

  useEffect(() => {
    const sync = () => refresh((n) => n + 1)
    window.addEventListener('light-status', sync)
    return () => window.removeEventListener('light-status', sync)
  }, [])

  return (
    <section className="fl-panel fl-install-card" aria-labelledby="install-heading">
      <h3 id="install-heading">Offline app &amp; device lab</h3>
      <p className="fl-status-line">
        {swReady ? (
          <CheckCircle2 size={16} aria-hidden="true" />
        ) : (
          <ShieldAlert size={16} aria-hidden="true" />
        )}
        <span>{swStatus}</span>
      </p>

      <div className="fl-inline-actions">
        {updateAvailable && (
          <button
            type="button"
            className="fl-btn fl-btn-primary"
            onClick={applyServiceWorkerUpdate}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Update ready — Refresh
          </button>
        )}
        {!standalone &&
          (deferredPrompt ? (
            <button
              type="button"
              className="fl-btn fl-btn-primary"
              onClick={async () => {
                const promptEvent = deferredPrompt
                deferredPrompt = undefined
                emitStatus()
                await promptEvent?.prompt()
              }}
            >
              <Download size={15} aria-hidden="true" />
              Install First Light
            </button>
          ) : (
            <p className="fl-hint">
              To install: open your browser menu and choose Install, or on iPhone tap Share → Add
              to Home Screen.
            </p>
          ))}
      </div>

      <p className="fl-hint">
        Memories and templates stay in this browser profile only. Anyone with access to this profile
        can read them.
      </p>

      <a className="fl-lab-link" href="/owner-lab.html">
        <span>Open Owner Lab (synthetic trust simulator)</span>
        <ExternalLink size={15} aria-hidden="true" />
      </a>
    </section>
  )
}
