import { parseLocalDateTime } from './dateTime'
import { validateSubject, type SubjectError } from './reminder'

/** Raw form values, before validation. */
export type ReminderDraft = { subject: string; date: string; time: string }

export type DraftErrors = {
  subject?: SubjectError
  date?: 'missing'
  /** 'invalid' and 'past' describe the date and time together. */
  time?: 'missing' | 'invalid' | 'past'
}

export type DraftResult =
  | { ok: true; subject: string; dueAt: number }
  | { ok: false; errors: DraftErrors }

export function validateDraft(draft: ReminderDraft, now: number): DraftResult {
  const errors: DraftErrors = {}
  const subjectError = validateSubject(draft.subject)
  if (subjectError) errors.subject = subjectError
  if (!draft.date) errors.date = 'missing'
  if (!draft.time) errors.time = 'missing'

  const dueAt = parseLocalDateTime(draft.date, draft.time)
  if (draft.date && draft.time) {
    if (dueAt === null) errors.time = 'invalid'
    else if (dueAt <= now) errors.time = 'past'
  }

  if (dueAt === null || Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, subject: draft.subject.trim(), dueAt }
}
