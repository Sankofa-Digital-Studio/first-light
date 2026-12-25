import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { attachLightDismissFallback, closeTopLayerDialog } from '../lib/webPlatform'

export interface NativeDialogProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  dismissMode?: 'any' | 'closerequest' | 'none'
  className?: string
  children: ReactNode
}

export function NativeDialog({
  open,
  onClose,
  title,
  subtitle,
  dismissMode = 'any',
  className,
  children,
}: NativeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.removeAttribute('data-closing')
      dialog.showModal()
    } else if (!open && dialog.open) {
      void closeTopLayerDialog(dialog)
    }
  }, [open])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    const handleCancel = (event: Event) => {
      event.preventDefault()
      if (dismissMode === 'none') return
      void closeTopLayerDialog(dialog)
    }

    const handleClose = () => {
      dialog.returnValue = ''
      dialog.removeAttribute('data-closing')
      onClose()
    }

    dialog.addEventListener('cancel', handleCancel)
    dialog.addEventListener('close', handleClose)
    const cleanupLightDismiss =
      dismissMode === 'any' ? attachLightDismissFallback(dialog) : () => {}

    return () => {
      dialog.removeEventListener('cancel', handleCancel)
      dialog.removeEventListener('close', handleClose)
      cleanupLightDismiss()
    }
  }, [dismissMode, onClose])

  const extraAttrs = { closedby: dismissMode } as Record<string, unknown>

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? descId : undefined}
      className={className ? `fl-dialog ${className}` : 'fl-dialog'}
      {...extraAttrs}
    >
      <div className="fl-dialog-inner">
        <header className="fl-dialog-head">
          <div className="fl-dialog-titles">
            <h1 id={titleId}>{title}</h1>
            {subtitle && (
              <p id={descId} className="fl-dialog-sub">
                {subtitle}
              </p>
            )}
          </div>
          {dismissMode !== 'none' && (
            <button
              type="button"
              className="fl-icon-btn"
              aria-label="Close dialog"
              onClick={() => {
                if (ref.current) void closeTopLayerDialog(ref.current)
              }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </header>
        <div className="fl-dialog-body">{children}</div>
      </div>
    </dialog>
  )
}
