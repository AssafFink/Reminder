import { sortReminders, validateSubject, type Reminder } from '../domain/reminder'

export const STORAGE_KEY = 'reminders-pwa:v1'
const SCHEMA_VERSION = 1

export type StorageError = 'corrupt' | 'unavailable' | 'write-failed'
export type StorageResult =
  | { ok: true; reminders: Reminder[] }
  | { ok: false; error: StorageError }

function isReminder(value: unknown): value is Reminder {
  if (typeof value !== 'object' || value === null) return false
  const { id, subject, dueAt, notifiedAt } = value as Record<string, unknown>
  return (
    typeof id === 'string' &&
    id !== '' &&
    typeof subject === 'string' &&
    validateSubject(subject) === null &&
    Number.isFinite(dueAt) &&
    // Beyond the range of Date, formatting would throw.
    !Number.isNaN(new Date(dueAt as number).getTime()) &&
    (notifiedAt === null || Number.isFinite(notifiedAt))
  )
}

/** Returns null for anything that is not exactly the known schema. */
function parse(json: string): Reminder[] | null {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return null
  }
  if (typeof data !== 'object' || data === null) return null
  const { schemaVersion, reminders } = data as Record<string, unknown>
  if (schemaVersion !== SCHEMA_VERSION || !Array.isArray(reminders)) return null
  if (!reminders.every(isReminder)) return null
  if (new Set(reminders.map((reminder) => reminder.id)).size !== reminders.length) return null
  return reminders
}

export function list(): StorageResult {
  let json: string | null
  try {
    // Merely accessing window.localStorage may throw a SecurityError.
    json = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return { ok: false, error: 'unavailable' }
  }
  if (json === null) return { ok: true, reminders: [] }
  const reminders = parse(json)
  return reminders
    ? { ok: true, reminders: sortReminders(reminders) }
    : { ok: false, error: 'corrupt' }
}

function write(reminders: Reminder[]): StorageResult {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, reminders }),
    )
  } catch {
    return { ok: false, error: 'write-failed' }
  }
  return { ok: true, reminders }
}

// Every change re-reads first, so a reminder saved by another window is never overwritten.

export function add(reminder: Reminder): StorageResult {
  const current = list()
  return current.ok ? write(sortReminders([...current.reminders, reminder])) : current
}

export function remove(id: string): StorageResult {
  const current = list()
  if (!current.ok) return current
  const remaining = current.reminders.filter((reminder) => reminder.id !== id)
  return remaining.length === current.reminders.length ? current : write(remaining)
}

/** Records a delivered system notification. A reminder deleted meanwhile stays deleted. */
export function markNotified(id: string, notifiedAt: number): StorageResult {
  const current = list()
  if (!current.ok || !current.reminders.some((reminder) => reminder.id === id)) return current
  return write(
    current.reminders.map((reminder) =>
      reminder.id === id ? { ...reminder, notifiedAt } : reminder,
    ),
  )
}

/** Replaces corrupt data only; data already repaired by another window is kept. */
export function reset(): StorageResult {
  const current = list()
  return !current.ok && current.error === 'corrupt' ? write([]) : current
}
