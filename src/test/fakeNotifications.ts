import { vi } from 'vitest'

/** Stands in for the browser's Notifications API, which jsdom does not have. */
export function installNotifications(permission: NotificationPermission) {
  const close = vi.fn()
  const registration = Object.assign(new EventTarget(), {
    active: {} as object | null,
    waiting: null as object | null,
    installing: null,
    update: () => Promise.resolve(),
    showNotification: vi.fn((_title: string, _options: NotificationOptions) => Promise.resolve()),
    getNotifications: vi.fn((_filter: { tag: string }) => Promise.resolve([{ close }])),
  })
  const getRegistration = vi.fn(
    (_scope: string): Promise<typeof registration | undefined> => Promise.resolve(registration),
  )
  const api = { permission, requestPermission: vi.fn(() => Promise.resolve(api.permission)) }
  vi.stubGlobal('Notification', api)
  vi.stubGlobal(
    'ServiceWorkerRegistration',
    class {
      showNotification() {}
    },
  )
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration, register: () => Promise.resolve(registration) },
  })
  return { api, registration, getRegistration, close }
}

export function uninstallNotifications() {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
}
