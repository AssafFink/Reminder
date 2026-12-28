import type { Reminder } from '../domain/reminder'
import { list, markNotified } from '../storage/reminderRepository'
import { showReminder } from './systemNotifications'

const needsNotification = ({ dueAt, notifiedAt }: Reminder, now: number) =>
  dueAt <= now && notifiedAt === null

/** Checks the current state, which may have changed since the reminders were read. */
function isStillNeeded(id: string): boolean {
  if (document.visibilityState === 'visible') return false
  const current = list()
  return (
    current.ok &&
    current.reminders.some(
      (reminder) => reminder.id === id && needsNotification(reminder, Date.now()),
    )
  )
}

/** Sends each due reminder at most once. A failure is retried only by a later call. */
export function createBackgroundNotifier() {
  // Being sent, or already sent. Also covers a delivery that could not be stored.
  const claimed = new Set<string>()

  async function send(reminder: Reminder) {
    const { id } = reminder
    claimed.add(id)
    if (await showReminder(reminder, () => isStillNeeded(id))) markNotified(id, Date.now())
    else claimed.delete(id)
  }

  /** Expects sorted reminders. */
  return function notify(reminders: readonly Reminder[], now: number) {
    for (const reminder of reminders) {
      if (needsNotification(reminder, now) && !claimed.has(reminder.id)) void send(reminder)
    }
  }
}
