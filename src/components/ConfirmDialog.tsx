import { useId, useRef, useState } from 'react'
import { DELETE_FAILED } from '../messages'
import { Dialog } from './Dialog'

type ConfirmDialogProps = {
  title: string
  message: string
  confirmLabel: string
  /** Returns whether the action succeeded. */
  onConfirm: () => boolean
  /** Hidden while a due reminder is shown, keeping its input. */
  suspended: boolean
  onRequestClose: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  suspended,
  onRequestClose,
}: ConfirmDialogProps) {
  const titleId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const isDone = useRef(false)
  const [failed, setFailed] = useState(false)

  function confirm() {
    if (isDone.current) return
    if (onConfirm()) {
      isDone.current = true
      onRequestClose()
    } else {
      setFailed(true)
    }
  }

  return (
    <Dialog
      className="modal"
      labelledBy={titleId}
      initialFocus={cancelRef}
      suspended={suspended}
      onRequestClose={onRequestClose}
    >
      <h2 id={titleId}>{title}</h2>
      <p>{message}</p>
      {failed && (
        <p className="error-text" role="alert">
          {DELETE_FAILED}
        </p>
      )}
      <div className="modal__actions">
        <button type="button" className="button button--primary" onClick={confirm}>
          {confirmLabel}
        </button>
        <button
          ref={cancelRef}
          type="button"
          className="button button--secondary"
          onClick={onRequestClose}
        >
          ביטול
        </button>
      </div>
    </Dialog>
  )
}
