export type Reminder = {
  id: string
  subject: string
  /** Unix timestamp in milliseconds. */
  dueAt: number
  /** When a system notification was delivered; null until then. */
  notifiedAt: number | null
}

export type SubjectError = 'empty' | 'too-long'

export const MAX_SUBJECT_LENGTH = 200

/** Counts code points, so a simple emoji is a single character. */
export function validateSubject(subject: string): SubjectError | null {
  const trimmed = subject.trim()
  if (trimmed === '') return 'empty'
  return Array.from(trimmed).length > MAX_SUBJECT_LENGTH ? 'too-long' : null
}

/** Earliest first; the id is a stable tie-breaker. */
export function sortReminders(reminders: readonly Reminder[]): Reminder[] {
  return [...reminders].sort(
    (a, b) => a.dueAt - b.dueAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}
