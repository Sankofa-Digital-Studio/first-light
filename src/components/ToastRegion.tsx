import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { announceStatus } from '../lib/webPlatform'

export interface ToastItem {
  id: number
  message: string
  tone?: 'info' | 'success' | 'error'
}

interface ToastCardProps {
  toast: ToastItem
  onDismiss: (id: number) => void
  liveEl: HTMLElement | null
}

function ToastCard({ toast, onDismiss, liveEl }: ToastCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)
  const pausedRef = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (document.querySelector('dialog:modal')) return

    const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover')
    if (supportsPopover && typeof el.showPopover === 'function') {
      try {
        el.showPopover()
      } catch {
        // Already open or detached
      }
    }
    announceStatus(toast.message, liveEl)

    const startTimer = () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        if (!pausedRef.current) onDismiss(toast.id)
      }, 4200)
    }
    startTimer()

    const pause = () => {
      pausedRef.current = true
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
    const resume = () => {
      pausedRef.current = false
      startTimer()
    }

    el.addEventListener('mouseenter', pause)
    el.addEventListener('mouseleave', resume)
    el.addEventListener('focusin', pause)
    el.addEventListener('focusout', resume)

    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      el.removeEventListener('mouseenter', pause)
      el.removeEventListener('mouseleave', resume)
      el.removeEventListener('focusin', pause)
      el.removeEventListener('focusout', resume)
      if (supportsPopover && typeof el.hidePopover === 'function') {
        try {
          if (el.matches(':popover-open')) el.hidePopover()
        } catch {
          // Ignore teardown errors
        }
      }
    }
  }, [liveEl, onDismiss, toast.id, toast.message])

  const popoverAttrs = { popover: 'manual' } as Record<string, unknown>

  return (
    <div
      ref={ref}
      className={`fl-toast fl-toast-${toast.tone ?? 'info'}`}
      {...popoverAttrs}
    >
      <span className="fl-toast-text">{toast.message}</span>
      <button
        type="button"
        className="fl-icon-btn fl-toast-close"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

export interface ToastRegionProps {
  toasts: ToastItem[]
  onDismiss: (id: number) => void
}

export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  const liveRef = useRef<HTMLDivElement>(null)

  return (
    <>
      <p className="visually-hidden">Status announcements</p>
      <div
        ref={liveRef}
        className="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      />
      <div role="region" aria-label="Notifications" className="fl-toast-region">
        {toasts.map((toast) => (
          <ToastCard
            key={toast.id}
            toast={toast}
            onDismiss={onDismiss}
            liveEl={liveRef.current}
          />
        ))}
      </div>
    </>
  )
}
