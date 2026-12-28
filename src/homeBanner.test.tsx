import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { reloadPage } from './pwa/page'
import { add, list } from './storage/reminderRepository'

vi.mock('./pwa/page', () => ({ reloadPage: vi.fn() }))

const UPDATE = 'גרסה חדשה זמינה'
const INSTALL =
  "כדי שהתזכורות יישמרו, הוסיפו את האפליקציה למסך הבית לפני שתיצרו תזכורות: לחצו על כפתור השיתוף ובחרו 'הוספה למסך הבית'"
const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'

class FakeWorker extends EventTarget {
  state = 'installing'
  postMessage = vi.fn()
  moveTo(state: string) {
    this.state = state
    this.dispatchEvent(new Event('statechange'))
  }
}

class FakeRegistration extends EventTarget {
  active: FakeWorker | null = null
  waiting: FakeWorker | null = null
  installing: FakeWorker | null = null
  update = vi.fn(() => Promise.resolve())

  discover() {
    const worker = (this.installing = new FakeWorker())
    this.dispatchEvent(new Event('updatefound'))
    return worker
  }
  finishInstalling() {
    const worker = this.installing!
    this.installing = null
    this.waiting = worker
    worker.moveTo('installed')
    return worker
  }
  activateWaiting() {
    const worker = this.waiting!
    this.waiting = null
    this.active = worker
    worker.moveTo('activated')
  }
}

let registration: FakeRegistration
let register: ReturnType<typeof vi.fn>

const installServiceWorker = () =>
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register } })

async function renderApp() {
  const view = render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  await act(async () => {})
  return view
}
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => fireEvent.click(button(name))
const banners = () => screen.queryAllByRole('status')
const returnToApp = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))
const withWaitingUpdate = () => {
  registration.active = new FakeWorker()
  registration.installing = new FakeWorker()
  return registration.finishInstalling()
}

beforeEach(() => {
  vi.stubEnv('PROD', true)
  vi.stubEnv('BASE_URL', '/Reminder/')
  vi.mocked(reloadPage).mockClear()
  registration = new FakeRegistration()
  register = vi.fn(() => Promise.resolve(registration))
  installServiceWorker()
})

afterEach(() => {
  vi.unstubAllEnvs()
  Reflect.deleteProperty(navigator, 'serviceWorker')
  Reflect.deleteProperty(navigator, 'standalone')
})

describe('update message', () => {
  it('registers the worker for the published path', async () => {
    await renderApp()
    expect(register).toHaveBeenCalledWith('/Reminder/sw.js', { scope: '/Reminder/' })
  })

  it('does not appear for the first installation', async () => {
    await renderApp()
    act(() => {
      registration.discover()
      registration.finishInstalling()
      registration.activateWaiting()
    })
    expect(banners()).toHaveLength(0)
  })

  it('appears for a version that was already waiting', async () => {
    withWaitingUpdate()
    await renderApp()
    expect(banners()).toHaveLength(1)
    expect(banners()[0]).toHaveTextContent(UPDATE)
  })

  it('appears for a version found during use, only once it is fully prepared', async () => {
    registration.active = new FakeWorker()
    await renderApp()
    act(() => void registration.discover())
    expect(banners()).toHaveLength(0)
    act(() => void registration.finishInstalling())
    expect(banners()[0]).toHaveTextContent(UPDATE)
  })

  it('reloads after approval, once the new version is active', async () => {
    add({ id: 'a', subject: 'a', dueAt: Date.now() + 3_600_000, notifiedAt: null })
    const worker = withWaitingUpdate()
    await renderApp()
    press('עדכון')
    expect(banners()).toHaveLength(0)
    expect(worker.postMessage.mock.calls).toEqual([[{ type: 'SKIP_WAITING' }]])
    expect(reloadPage).not.toHaveBeenCalled()
    act(() => registration.activateWaiting())
    expect(reloadPage).toHaveBeenCalled()
    expect(list()).toMatchObject({ ok: true, reminders: [{ id: 'a' }] })
  })

  it('does not reload while a form is open', async () => {
    withWaitingUpdate()
    await renderApp()
    press('עדכון')
    press('הוספת תזכורת')
    fireEvent.change(screen.getByLabelText(/נושא/), { target: { value: 'טיוטה' } })
    act(() => registration.activateWaiting())
    expect(reloadPage).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/נושא/)).toHaveValue('טיוטה')
    press('ביטול')
    await waitFor(() => expect(reloadPage).toHaveBeenCalled())
  })

  it('does not reload while a due reminder is shown', async () => {
    withWaitingUpdate()
    await renderApp()
    press('עדכון')
    add({ id: 'due', subject: 'due', dueAt: Date.now() - 1000, notifiedAt: null })
    await returnToApp()
    act(() => registration.activateWaiting())
    expect(screen.getByRole('dialog', { name: 'תזכורת' })).toBeInTheDocument()
    expect(reloadPage).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 450))
    press('הבנתי')
    await waitFor(() => expect(reloadPage).toHaveBeenCalled())
  })

  it('leaves this window alone when another one updates, until it is approved here', async () => {
    withWaitingUpdate()
    await renderApp()
    act(() => registration.activateWaiting())
    expect(reloadPage).not.toHaveBeenCalled()
    press('עדכון')
    expect(reloadPage).toHaveBeenCalled()
  })

  it('looks for a new version on return to the app, ignoring failures', async () => {
    registration.update.mockRejectedValue(new Error('offline'))
    const { unmount } = await renderApp()
    await returnToApp()
    // Strict Mode must not leave a second listener behind.
    expect(registration.update).toHaveBeenCalledTimes(1)
    unmount()
    await returnToApp()
    expect(registration.update).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['registration fails', () => register.mockRejectedValue(new Error('failed'))],
    ['service workers are missing', () => Reflect.deleteProperty(navigator, 'serviceWorker')],
  ])('keeps the app usable when %s', async (_name, breakIt) => {
    breakIt()
    await renderApp()
    expect(banners()).toHaveLength(0)
    press('הוספת תזכורת')
    fireEvent.change(screen.getByLabelText(/נושא/), { target: { value: 'חלב' } })
    press('שמירה')
    expect(await screen.findByRole('heading', { level: 3, name: 'חלב' })).toBeInTheDocument()
  })
})

describe('install message on iPhone', () => {
  beforeEach(() => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_SAFARI)
  })

  it('appears before the first reminder, and does not block the app', async () => {
    await renderApp()
    expect(banners()).toHaveLength(1)
    expect(banners()[0]).toHaveTextContent(INSTALL)
    expect(button('הוספת תזכורת')).toBeEnabled()
  })

  it('does not appear in the installed app', async () => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
    await renderApp()
    expect(banners()).toHaveLength(0)
  })

  it('is hidden until the next time the app is opened, returning focus', async () => {
    const { unmount } = await renderApp()
    press('לא עכשיו')
    expect(banners()).toHaveLength(0)
    expect(button('הוספת תזכורת')).toHaveFocus()
    unmount()
    await renderApp()
    expect(banners()).toHaveLength(1)
  })

  it('gives way to the update message, one at a time', async () => {
    withWaitingUpdate()
    await renderApp()
    expect(banners()).toHaveLength(1)
    expect(banners()[0]).toHaveTextContent(UPDATE)
    press('לא עכשיו')
    expect(banners()).toHaveLength(1)
    expect(banners()[0]).toHaveTextContent(INSTALL)
  })
})
