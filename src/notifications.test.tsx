import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { add, list, remove } from './storage/reminderRepository'
import { installNotifications, uninstallNotifications } from './test/fakeNotifications'

const NOW = new Date(2027, 0, 4, 10, 0).getTime()
const MINUTE = 60_000
const OFFER =
  'רוצים לקבל התראות גם כשהאפליקציה ברקע? נושא התזכורת עשוי להופיע במסך הנעילה'
const OFF = 'ההתראות כבויות. תזכורות שהגיע זמנן יוצגו כשתפתחו את האפליקציה'

let fake: ReturnType<typeof installNotifications>

async function renderApp() {
  const view = render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  await act(async () => {})
  return view
}
const seed = (id: string, dueAt: number) => add({ id, subject: id, dueAt, notifiedAt: null })
const stored = () => {
  const result = list()
  if (!result.ok) throw new Error(result.error)
  return result.reminders
}
const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const setVisibility = async (value: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value)
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
}
const popup = () => screen.queryByRole('dialog', { name: 'תזכורת' })
const shown = () => fake.registration.showNotification
const shownSubjects = () => shown().mock.calls.map(([, options]) => options.body)

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout', 'performance'],
    now: NOW,
  })
  fake = installNotifications('granted')
})
afterEach(uninstallNotifications)

describe('delivery', () => {
  it('uses only the popup in the foreground', async () => {
    seed('a', NOW + MINUTE)
    await renderApp()
    await advance(2 * MINUTE)
    expect(popup()).toBeInTheDocument()
    expect(shown()).not.toHaveBeenCalled()
    expect(stored()[0].notifiedAt).toBeNull()
  })

  it('notifies once in the background, and presents the reminder on return', async () => {
    seed('a', NOW + MINUTE)
    await renderApp()
    await setVisibility('hidden')
    await advance(MINUTE - 1)
    expect(shown()).not.toHaveBeenCalled()
    await advance(5 * MINUTE)
    expect(shownSubjects()).toEqual(['a'])
    expect(popup()).toBeNull()
    expect(stored()).toMatchObject([{ id: 'a', notifiedAt: NOW + MINUTE }])

    await setVisibility('visible')
    expect(popup()).toHaveTextContent('a')
    expect(fake.close).not.toHaveBeenCalled()
    await advance(500)
    await act(async () => {
      fireEvent.click(within(popup()!).getByRole('button', { name: 'הבנתי' }))
    })
    expect(stored()).toEqual([])
    expect(fake.registration.getNotifications).toHaveBeenCalledWith({ tag: 'a' })
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('notifies about each due reminder in order, except those already delivered', async () => {
    seed('later', NOW + 2)
    seed('first', NOW + 1)
    add({ id: 'delivered', subject: 'delivered', dueAt: NOW, notifiedAt: NOW })
    await setVisibility('hidden')
    await renderApp()
    await advance(MINUTE)
    expect(shownSubjects()).toEqual(['first', 'later'])
  })

  it('does not send twice while the first attempt is pending', async () => {
    let finish!: () => void
    shown().mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    seed('a', NOW)
    await setVisibility('hidden')
    await renderApp()
    await advance(2 * MINUTE)
    expect(shown()).toHaveBeenCalledTimes(1)
    await act(async () => finish())
    expect(stored()[0].notifiedAt).toBe(NOW + 2 * MINUTE)
  })

  it('does not notify when the user returns while the worker is awaited', async () => {
    let finish!: () => void
    fake.getRegistration.mockReturnValue(
      new Promise((resolve) => (finish = () => resolve(fake.registration))),
    )
    seed('a', NOW)
    await setVisibility('hidden')
    await renderApp()
    await setVisibility('visible')
    await act(async () => finish())
    expect(shown()).not.toHaveBeenCalled()
    expect(popup()).toBeInTheDocument()
  })

  it('does not notify about a reminder deleted before its time', async () => {
    seed('a', NOW + MINUTE)
    await renderApp()
    await setVisibility('hidden')
    remove('a')
    await advance(2 * MINUTE)
    expect(shown()).not.toHaveBeenCalled()
  })

  it('tries again only at the next check after a failure', async () => {
    shown().mockRejectedValueOnce(new TypeError())
    seed('a', NOW)
    await setVisibility('hidden')
    await renderApp()
    expect(shown()).toHaveBeenCalledTimes(1)
    expect(stored()[0].notifiedAt).toBeNull()
    await advance(29_999)
    expect(shown()).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(shown()).toHaveBeenCalledTimes(2)
    expect(stored()[0].notifiedAt).toBe(NOW + 30_000)
  })

  it('does not send again when the delivery could not be stored', async () => {
    seed('a', NOW)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    await setVisibility('hidden')
    await renderApp()
    await advance(2 * MINUTE)
    expect(shown()).toHaveBeenCalledTimes(1)
    expect(stored()[0].notifiedAt).toBeNull()
  })

  it.each<[string, () => void]>([
    ['permission is denied', () => (fake.api.permission = 'denied')],
    ['the API is missing', () => Reflect.deleteProperty(window, 'Notification')],
    ['there is no worker', () => fake.getRegistration.mockResolvedValue(undefined)],
    ['showing fails', () => shown().mockRejectedValue(new TypeError())],
  ])('keeps the reminder for the return when %s', async (_name, breakIt) => {
    breakIt()
    seed('a', NOW + MINUTE)
    await renderApp()
    await setVisibility('hidden')
    await advance(2 * MINUTE)
    expect(stored()).toMatchObject([{ id: 'a', notifiedAt: null }])
    await setVisibility('visible')
    expect(popup()).toHaveTextContent('a')
  })
})

describe('permission messages', () => {
  const banner = () => screen.queryByRole('status')
  const press = (name: string) =>
    act(async () => void fireEvent.click(screen.getByRole('button', { name })))

  beforeEach(() => {
    fake.api.permission = 'default'
  })

  it('offers notifications after the first reminder is saved, without asking by itself', async () => {
    await renderApp()
    expect(banner()).toBeNull()
    await press('הוספת תזכורת')
    fireEvent.change(screen.getByLabelText(/נושא/), { target: { value: 'חלב' } })
    await press('שמירה')
    await advance(20)
    expect(banner()).toHaveTextContent(OFFER)
    expect(fake.api.requestPermission).not.toHaveBeenCalled()
  })

  it('shows nothing more once allowed', async () => {
    seed('a', NOW + MINUTE)
    await renderApp()
    fake.api.permission = 'granted'
    await press('אפשר התראות')
    expect(fake.api.requestPermission).toHaveBeenCalledTimes(1)
    expect(banner()).toBeNull()
    expect(screen.getByRole('button', { name: 'הוספת תזכורת' })).toHaveFocus()
  })

  it('explains a refusal once, and never asks again', async () => {
    seed('a', NOW + MINUTE)
    const { unmount } = await renderApp()
    fake.api.permission = 'denied'
    await press('אפשר התראות')
    expect(banner()).toHaveTextContent(OFF)
    await press('הבנתי')
    expect(banner()).toBeNull()
    unmount()
    await renderApp()
    expect(banner()).toBeNull()
    expect(fake.api.requestPermission).toHaveBeenCalledTimes(1)
  })

  it.each(['לא עכשיו', 'אפשר התראות'])(
    'returns the next time the app is opened when left undecided by "%s"',
    async (name) => {
      seed('a', NOW + MINUTE)
      const { unmount } = await renderApp()
      await press(name)
      expect(banner()).toBeNull()
      unmount()
      await renderApp()
      expect(banner()).toHaveTextContent(OFFER)
    },
  )

  it('waits behind the update message', async () => {
    vi.stubEnv('PROD', true)
    fake.registration.waiting = {}
    seed('a', NOW + MINUTE)
    await renderApp()
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(banner()).toHaveTextContent('גרסה חדשה זמינה')
    await press('לא עכשיו')
    expect(banner()).toHaveTextContent(OFFER)
    vi.unstubAllEnvs()
  })
})
