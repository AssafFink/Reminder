import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import '../styles/dialog.css'

type DialogProps = {
  className: string
  labelledBy: string
  describedBy?: string
  initialFocus: RefObject<HTMLElement | null>
  /** Hides the dialog while keeping it mounted, so nothing typed in it is lost. */
  suspended?: boolean
  /** Must be safe to call more than once. Without it, the user cannot dismiss the dialog. */
  onRequestClose?: () => void
  children: ReactNode
}

/** A native modal dialog that is open for as long as it is mounted and not suspended. */
export function Dialog({
  className,
  labelledBy,
  describedBy,
  initialFocus,
  suspended = false,
  onRequestClose,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const focusToRestore = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const element = ref.current!
    if (suspended) {
      if (!element.open) return
      const focused = document.activeElement
      focusToRestore.current =
        focused instanceof HTMLElement && element.contains(focused) ? focused : null
      element.close()
      return
    }
    if (!element.open) element.showModal()
    const target = focusToRestore.current ?? initialFocus.current
    focusToRestore.current = null
    target?.focus()
  }, [initialFocus, suspended])

  function handleClose() {
    // The event is asynchronous: it also reports a suspension, possibly one already over.
    if (suspended || ref.current?.open) return
    if (onRequestClose) onRequestClose()
    else ref.current?.showModal()
  }

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // Escape, and the back button in Chrome on Android, arrive as "cancel".
      onCancel={(event) => {
        event.preventDefault()
        onRequestClose?.()
      }}
      // The browser may close the dialog without honouring preventDefault.
      onClose={handleClose}
    >
      {children}
    </dialog>
  )
}
