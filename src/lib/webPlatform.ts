import { flushSync } from 'react-dom'

type ViewTransitionLike = {
  finished: Promise<void>
}

type DocumentWithModernApis = Document & {
  startViewTransition?: (cb: () => void) => ViewTransitionLike
  ariaNotify?: (message: string) => void
}

let cachedDisplayTransitionSupport: boolean | undefined

export function withViewTransition(
  update: () => void,
  focusTarget?: () => HTMLElement | null,
): void {
  const doc = typeof document !== 'undefined' ? (document as DocumentWithModernApis) : null
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const applyFocus = () => {
    const target = focusTarget?.()
    if (target) {
      target.focus({ preventScroll: true })
    }
  }

  if (!doc || !doc.startViewTransition || prefersReduced) {
    update()
    requestAnimationFrame(applyFocus)
    return
  }

  const transition = doc.startViewTransition(() => {
    flushSync(update)
  })
  void transition.finished.finally(applyFocus)
}

export function attachLightDismissFallback(dialog: HTMLDialogElement): () => void {
  if ('closedBy' in HTMLDialogElement.prototype) {
    return () => {}
  }

  let pressedOutside = false
  const isOutside = (event: PointerEvent) => {
    const rect = dialog.getBoundingClientRect()
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
  }

  const onPointerDown = (event: PointerEvent) => {
    pressedOutside = isOutside(event)
  }
  const onPointerUp = (event: PointerEvent) => {
    if (pressedOutside && isOutside(event) && dialog.open) {
      void closeTopLayerDialog(dialog)
    }
    pressedOutside = false
  }

  dialog.addEventListener('pointerdown', onPointerDown)
  dialog.addEventListener('pointerup', onPointerUp)
  return () => {
    dialog.removeEventListener('pointerdown', onPointerDown)
    dialog.removeEventListener('pointerup', onPointerUp)
  }
}

export function canTransitionDisplay(): boolean {
  if (cachedDisplayTransitionSupport !== undefined) return cachedDisplayTransitionSupport
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false
  }
  const probe = document.createElement('div')
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;'
  document.body.appendChild(probe)
  getComputedStyle(probe).display
  probe.style.display = 'none'
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block'
  probe.remove()
  return cachedDisplayTransitionSupport
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    canTransitionDisplay()
  )
}

export async function closeTopLayerDialog(
  dialog: HTMLDialogElement,
  returnValue?: string,
): Promise<void> {
  if (!dialog.open) return
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '')
    const animations = dialog.getAnimations?.({ subtree: true }) ?? []
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise((resolve) => window.setTimeout(resolve, 420)),
      ])
    }
    if (!dialog.hasAttribute('data-closing')) return
    dialog.removeAttribute('data-closing')
  }
  if (dialog.open) {
    dialog.close(returnValue)
  }
}

export function announceStatus(message: string, fallbackEl?: HTMLElement | null): void {
  const doc = typeof document !== 'undefined' ? (document as DocumentWithModernApis) : null
  if (doc?.ariaNotify) {
    try {
      doc.ariaNotify(message)
      return
    } catch {
      // Fall through to live region
    }
  }
  if (fallbackEl) {
    fallbackEl.textContent = ''
    requestAnimationFrame(() => {
      fallbackEl.textContent = message
    })
  }
}
