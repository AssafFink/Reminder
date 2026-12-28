import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { defaultDueFields } from '../domain/dateTime'
import type { DraftErrors, ReminderDraft } from '../domain/draft'
import type { CreateResult } from '../hooks/useReminders'
import { DATE_ERRORS, SAVE_FAILED, SUBJECT_ERRORS, TIME_ERRORS } from '../messages'
import '../styles/add-reminder.css'
import { Dialog } from './Dialog'
import { ArrowRightIcon } from './icons'

type AddReminderDialogProps = {
  onSave: (draft: ReminderDraft) => CreateResult
  /** Hidden while a due reminder is shown, keeping its input. */
  suspended: boolean
  onRequestClose: () => void
}

export function AddReminderDialog({ onSave, suspended, onRequestClose }: AddReminderDialogProps) {
  const id = useId()
  const subjectRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const timeRef = useRef<HTMLInputElement>(null)
  const isSaved = useRef(false)

  const [draft, setDraft] = useState<ReminderDraft>(() => ({
    subject: '',
    ...defaultDueFields(Date.now()),
  }))
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saveFailed, setSaveFailed] = useState(false)

  // 'invalid' and 'past' concern the date and time together.
  const isPairInvalid = errors.time === 'invalid' || errors.time === 'past'
  const isDateInvalid = Boolean(errors.date) || isPairInvalid

  // The errors object is replaced only by a failed save or by an edit.
  const shouldFocusError = useRef(false)
  useEffect(() => {
    if (!shouldFocusError.current) return
    shouldFocusError.current = false
    const target = errors.subject ? subjectRef : isDateInvalid ? dateRef : timeRef
    target.current?.focus()
  }, [errors, isDateInvalid])

  function change(field: keyof ReminderDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      if (field === 'date' && isPairInvalid) delete next.time
      return next
    })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (isSaved.current) return
    const result = onSave(draft)
    if (result.ok) {
      isSaved.current = true
      onRequestClose()
      return
    }
    setSaveFailed(result.reason === 'save-failed')
    if (result.reason === 'invalid') {
      shouldFocusError.current = true
      setErrors(result.errors)
    }
  }

  const subjectErrorId = `${id}-subject-error`
  const dateErrorId = `${id}-date-error`
  const timeErrorId = `${id}-time-error`

  return (
    <Dialog
      className="add"
      labelledBy={`${id}-title`}
      initialFocus={subjectRef}
      suspended={suspended}
      onRequestClose={onRequestClose}
    >
      <header className="add__header">
        <button type="button" className="icon-button" aria-label="חזרה" onClick={onRequestClose}>
          <ArrowRightIcon size={28} />
        </button>
        <h2 id={`${id}-title`}>הוספת תזכורת</h2>
      </header>

      <form className="add__form" noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-subject`}>
            נושא <span aria-hidden="true">*</span>
          </label>
          <input
            ref={subjectRef}
            id={`${id}-subject`}
            type="text"
            autoComplete="off"
            placeholder="הקלד נושא לתזכורת"
            value={draft.subject}
            onChange={(event) => change('subject', event.target.value)}
            aria-required="true"
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={errors.subject && subjectErrorId}
          />
          {errors.subject && (
            <p id={subjectErrorId} className="error-text">
              {SUBJECT_ERRORS[errors.subject]}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${id}-date`}>
            תאריך יעד <span aria-hidden="true">*</span>
          </label>
          <input
            ref={dateRef}
            id={`${id}-date`}
            type="date"
            value={draft.date}
            onChange={(event) => change('date', event.target.value)}
            aria-required="true"
            aria-invalid={isDateInvalid}
            aria-describedby={errors.date ? dateErrorId : isPairInvalid ? timeErrorId : undefined}
          />
          {errors.date && (
            <p id={dateErrorId} className="error-text">
              {DATE_ERRORS[errors.date]}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${id}-time`}>
            שעת יעד <span aria-hidden="true">*</span>
          </label>
          <input
            ref={timeRef}
            id={`${id}-time`}
            type="time"
            value={draft.time}
            onChange={(event) => change('time', event.target.value)}
            aria-required="true"
            aria-invalid={Boolean(errors.time)}
            aria-describedby={errors.time && timeErrorId}
          />
          {errors.time && (
            <p id={timeErrorId} className="error-text">
              {TIME_ERRORS[errors.time]}
            </p>
          )}
        </div>

        <p className="add__note">
          אם האפליקציה סגורה או הטלפון נעול, התזכורת עשויה להופיע רק בפתיחה הבאה.
        </p>

        <div className="add__actions">
          {saveFailed && (
            <p className="error-text" role="alert">
              {SAVE_FAILED}
            </p>
          )}
          <button type="submit" className="button button--primary">
            שמירה
          </button>
          <button type="button" className="button button--secondary" onClick={onRequestClose}>
            ביטול
          </button>
        </div>
      </form>
    </Dialog>
  )
}
