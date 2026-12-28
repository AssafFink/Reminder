import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import '../styles/dialog.css'

type DialogProps = {
  className: string
  labelledBy: string
  initialFocus: RefObject<HTMLElement | null>
  /** Must be safe to call more than once. */
  onRequestClose: () => void
  children: ReactNode
}

/** A native modal dialog that is open for as long as it is mounted. */
export function Dialog({
  className,
  labelledBy,
  initialFocus,
  onRequestClose,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = ref.current!
    if (!element.open) element.showModal()
    initialFocus.current?.focus()
  }, [initialFocus])

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      // Escape, and the back button in Chrome on Android, arrive as "cancel".
      onCancel={(event) => {
        event.preventDefault()
        onRequestClose()
      }}
      // The browser may close the dialog without honouring preventDefault.
      onClose={onRequestClose}
    >
      {children}
    </dialog>
  )
}
