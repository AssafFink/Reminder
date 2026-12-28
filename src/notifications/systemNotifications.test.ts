import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { installNotifications, uninstallNotifications } from '../test/fakeNotifications'
import { askPermission, canAskPermission, closeReminder, showReminder } from './systemNotifications'

const reminder = { id: 'a', subject: 'להתקשר לרופא', dueAt: 1, notifiedAt: null }
const show = () => showReminder(reminder, () => true)

let fake: ReturnType<typeof installNotifications>
beforeEach(() => {
  fake = installNotifications('granted')
})
afterEach(uninstallNotifications)

describe('showing a notification', () => {
  it('hands the subject to the service worker once', async () => {
    expect(await show()).toBe(true)
    expect(fake.getRegistration).toHaveBeenCalledWith(import.meta.env.BASE_URL)
    expect(fake.registration.showNotification.mock.calls).toEqual([
      [
        'תזכורת',
        {
          body: 'להתקשר לרופא',
          tag: 'a',
          icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
          lang: 'he',
          dir: 'rtl',
        },
      ],
    ])
  })

  it.each<[string, () => void]>([
    ['permission was not requested', () => (fake.api.permission = 'default')],
    ['permission was denied', () => (fake.api.permission = 'denied')],
    ['the API is missing', () => Reflect.deleteProperty(window, 'Notification')],
    ['service workers are missing', () => Reflect.deleteProperty(navigator, 'serviceWorker')],
    ['there is no registration', () => fake.getRegistration.mockResolvedValue(undefined)],
    ['no worker is active', () => (fake.registration.active = null)],
    ['the registration is rejected', () => fake.getRegistration.mockRejectedValue(new Error())],
  ])('reports failure when %s', async (_name, breakIt) => {
    breakIt()
    expect(await show()).toBe(false)
    expect(fake.registration.showNotification).not.toHaveBeenCalled()
  })

  it('reports failure when the browser refuses to show it', async () => {
    fake.registration.showNotification.mockRejectedValue(new TypeError())
    expect(await show()).toBe(false)
  })

  it('checks that it is still needed after waiting for the worker', async () => {
    expect(await showReminder(reminder, () => false)).toBe(false)
    expect(fake.registration.showNotification).not.toHaveBeenCalled()
  })
})

describe('permission', () => {
  it('can be asked for only while undecided and supported', () => {
    expect(canAskPermission()).toBe(false)
    fake.api.permission = 'denied'
    expect(canAskPermission()).toBe(false)
    fake.api.permission = 'default'
    expect(canAskPermission()).toBe(true)
    Reflect.deleteProperty(window, 'Notification')
    expect(canAskPermission()).toBe(false)
  })

  it('treats a failed request as undecided', async () => {
    fake.api.requestPermission.mockRejectedValue(new Error())
    expect(await askPermission()).toBe('default')
  })
})

describe('closing a notification', () => {
  it('closes only the given reminder', async () => {
    await closeReminder('a')
    expect(fake.registration.getNotifications).toHaveBeenCalledWith({ tag: 'a' })
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('ignores failures and missing support', async () => {
    fake.registration.getNotifications.mockRejectedValue(new Error())
    await expect(closeReminder('a')).resolves.toBeUndefined()
    uninstallNotifications()
    await expect(closeReminder('a')).resolves.toBeUndefined()
  })
})
