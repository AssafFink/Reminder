const MINUTE = 60_000

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

/** Now + 5 minutes, rounded up to a whole minute, as values for the native inputs. */
export function defaultDueFields(now: number): { date: string; time: string } {
  const due = new Date(Math.ceil((now + 5 * MINUTE) / MINUTE) * MINUTE)
  return {
    date: `${pad(due.getFullYear(), 4)}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`,
    time: `${pad(due.getHours())}:${pad(due.getMinutes())}`,
  }
}

/**
 * Parses local date and time fields. Returns null when the moment does not exist,
 * including the hour skipped by daylight saving. A repeated hour resolves to the earlier one.
 */
export function parseLocalDateTime(date: string, time: string): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time)
  if (!dateMatch || !timeMatch) return null

  const [year, month, day] = dateMatch.slice(1).map(Number)
  const [hours, minutes] = timeMatch.slice(1).map(Number)
  const parsed = new Date(year, month - 1, day, hours, minutes)
  const matches =
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day &&
    parsed.getHours() === hours &&
    parsed.getMinutes() === minutes
  return matches ? parsed.getTime() : null
}

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat('he-IL', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export const formatDate = (timestamp: number) => dateFormat.format(timestamp)
export const formatTime = (timestamp: number) => timeFormat.format(timestamp)
