import type { Reminder } from '../domain/reminder'

/** The API is missing in some browsers, including an iPhone where the app is not installed. */
const isSupported = () =>
  'Notification' in window &&
  'serviceWorker' in navigator &&
  'ServiceWorkerRegistration' in window &&
  'showNotification' in ServiceWorkerRegistration.prototype

// Unlike serviceWorker.ready, this also settles when there is no worker.
const getRegistration = () => navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)

export const canAskPermission = () => isSupported() && Notification.permission === 'default'

/** Must be called directly from a press, or iOS refuses to ask. */
export async function askPermission(): Promise<NotificationPermission> {
  try {
    return await Notification.requestPermission()
  } catch {
    return 'default'
  }
}

/**
 * Returns whether the notification was handed to the system, not whether it was seen.
 * The page may change while waiting for the worker, hence the check right before showing.
 */
export async function showReminder(
  { id, subject }: Reminder,
  isStillNeeded: () => boolean,
): Promise<boolean> {
  if (!isSupported() || Notification.permission !== 'granted') return false
  try {
    const registration = await getRegistration()
    if (!registration?.active || !isStillNeeded()) return false
    await registration.showNotification('תזכורת', {
      body: subject,
      tag: id,
      icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
      lang: 'he',
      dir: 'rtl',
    })
    return true
  } catch {
    return false
  }
}

/** Best effort: removes a notification that is still displayed. */
export async function closeReminder(id: string): Promise<void> {
  if (!isSupported()) return
  try {
    const registration = await getRegistration()
    const notifications = await registration?.getNotifications({ tag: id })
    notifications?.forEach((notification) => notification.close())
  } catch {
    // Not supported.
  }
}
