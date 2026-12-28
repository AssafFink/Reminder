import type { Reminder } from '../domain/reminder'

/** Also bounds how late a change of the device clock is noticed. */
export const MAX_DELAY = 30_000

/** Time until the next check, or null when there is nothing to wait for. */
export function nextDelay(reminders: readonly Reminder[], now: number): number | null {
  if (reminders.length === 0) return null
  const untilDue = reminders.map(({ dueAt }) => dueAt - now).filter((delay) => delay > 0)
  return Math.min(MAX_DELAY, ...untilDue)
}

/**
 * Runs the check now, whenever the page returns to activity, and after the delay that the
 * check itself returns. There is never more than one timer.
 */
export function startScheduler(check: () => number | null) {
  let timer: ReturnType<typeof setTimeout> | undefined

  function run() {
    clearTimeout(timer)
    const delay = check()
    timer = delay === null ? undefined : setTimeout(run, delay)
  }

  function stop() {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', run)
    window.removeEventListener('pageshow', run)
    window.removeEventListener('focus', run)
  }

  document.addEventListener('visibilitychange', run)
  window.addEventListener('pageshow', run)
  window.addEventListener('focus', run)
  run()

  return { run, stop }
}
