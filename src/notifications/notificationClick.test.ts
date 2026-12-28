// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'

const SCOPE = 'https://example.com/Reminder/'
const code = readFileSync('public/notification-click.js', 'utf8')

/** Runs the real worker file and presses a notification. */
async function press(windows: { url: string; focus: () => Promise<unknown> }[]) {
  let listener!: (event: object) => void
  let done: Promise<unknown> | undefined
  const close = vi.fn()
  const openWindow = vi.fn(() => Promise.resolve())
  const matchAll = vi.fn(() => Promise.resolve(windows))
  const self = {
    registration: { scope: SCOPE },
    clients: { matchAll, openWindow },
    addEventListener: (type: string, added: typeof listener) => {
      expect(type).toBe('notificationclick')
      listener = added
    },
  }
  new Function('self', code)(self)
  listener({ notification: { close }, waitUntil: (work: Promise<unknown>) => (done = work) })
  await done
  expect(close).toHaveBeenCalledTimes(1)
  expect(matchAll).toHaveBeenCalledWith({ type: 'window', includeUncontrolled: true })
  return openWindow
}

it('focuses the open app, ignoring other sites on the same origin', async () => {
  const other = { url: 'https://example.com/Other/', focus: vi.fn(() => Promise.resolve()) }
  const app = { url: SCOPE, focus: vi.fn(() => Promise.resolve()) }
  const openWindow = await press([other, app])
  expect(app.focus).toHaveBeenCalledTimes(1)
  expect(other.focus).not.toHaveBeenCalled()
  expect(openWindow).not.toHaveBeenCalled()
})

it('opens the app when it is closed', async () => {
  expect(await press([])).toHaveBeenCalledWith(SCOPE)
})

it('opens the app when focusing fails', async () => {
  const app = { url: SCOPE, focus: () => Promise.reject(new Error()) }
  expect(await press([app])).toHaveBeenCalledWith(SCOPE)
})
