import { useEffect, useId, useRef, useState } from 'react'
import { formatDate, formatTime } from '../domain/dateTime'
import type { DueReminder } from '../hooks/useReminders'
import { DELETE_FAILED } from '../messages'
import { Dialog } from './Dialog'
import { BellIcon, CalendarIcon, ClockIcon } from './icons'

/** Presses this soon after the reminder appears were not meant for it. */
const PRESS_GUARD = 400

type DueReminderDialogProps = DueReminder & {
  /** Returns whether the reminder was deleted. */
  onAcknowledge: () => boolean
}

/** Render with the reminder's id as the key, so each one starts afresh. */
export function DueReminderDialog({
  reminder,
  position,
  total,
  onAcknowledge,
}: DueReminderDialogProps) {
  const id = useId()
  // Focusing the title rather than the button keeps typing from acknowledging by accident.
  const titleRef = useRef<HTMLHeadingElement>(null)
  const shownAt = useRef(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    shownAt.current = performance.now()
  }, [])

  function acknowledge() {
    if (performance.now() - shownAt.current < PRESS_GUARD) return
    if (!onAcknowledge()) setFailed(true)
  }

  return (
    <Dialog
      className="modal modal--due"
      labelledBy={`${id}-title`}
      describedBy={`${id}-subject ${id}-due`}
      initialFocus={titleRef}
    >
      <BellIcon size={48} />
      <h2 ref={titleRef} id={`${id}-title`} tabIndex={-1}>
        תזכורת
      </h2>
      {total > 1 && (
        <p className="due__counter">
          {position} מתוך {total}
        </p>
      )}
      <h3 id={`${id}-subject`} className="due__subject">
        {reminder.subject}
      </h3>
      <p id={`${id}-due`} className="due__moment">
        <CalendarIcon />
        <span dir="ltr">{formatDate(reminder.dueAt)}</span>
        <ClockIcon />
        <span dir="ltr">{formatTime(reminder.dueAt)}</span>
      </p>
      {failed && (
        <p className="error-text" role="alert">
          {DELETE_FAILED}
        </p>
      )}
      <button type="button" className="button button--primary" onClick={acknowledge}>
        הבנתי
      </button>
    </Dialog>
  )
}
