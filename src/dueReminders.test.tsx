import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { add, list, remove, STORAGE_KEY } from './storage/reminderRepository'

const NOW = new Date(2027, 0, 4, 10, 0).getTime()
const MINUTE = 60_000

const renderApp = () =>
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const seed = (id: string, dueAt: number, subject = id) =>
  add({ id, subject, dueAt, notifiedAt: null })
const stored = () => {
  const result = list()
  return result.ok ? result.reminders.map(({ id }) => id) : result.error
}
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const popup = () => screen.queryByRole('dialog', { name: 'תזכורת' })
const subject = () => within(popup()!).getByRole('heading', { level: 3 }).textContent
/** A deliberate press, after the guard against accidental ones. */
const acknowledge = () => {
  advance(500)
  fireEvent.click(button('הבנתי'))
}
const openDialogs = () => document.querySelectorAll('dialog[open]')
const setVisibility = (value: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}
const otherWindowChanged = () =>
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY })))
/** jsdom schedules history traversal with setTimeout, which is faked here. */
const settleHistory = () => act(async () => void (await vi.advanceTimersByTimeAsync(20)))

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout', 'performance'],
    now: NOW,
  })
})

describe('presenting a reminder', () => {
  it('appears exactly on time with its subject and moment, and is deleted by the button', () => {
    seed('a', NOW + MINUTE, 'להתקשר לרופא')
    const { unmount } = renderApp()
    advance(MINUTE - 1)
    expect(popup()).toBeNull()
    advance(1)
    expect(subject()).toBe('להתקשר לרופא')
    expect(popup()).toHaveTextContent('04.01.2027')
    expect(popup()).toHaveTextContent('10:01')
    expect(popup()).not.toHaveTextContent('מתוך')
    expect(stored()).toEqual(['a'])

    acknowledge()
    expect(popup()).toBeNull()
    expect(stored()).toEqual([])
    expect(screen.getByText('אין לך תזכורות כרגע')).toBeInTheDocument()
    expect(button('הוספת תזכורת')).toHaveFocus()

    unmount()
    renderApp()
    expect(popup()).toBeNull()
  })

  it('presents a reminder created in the form when its time comes', async () => {
    renderApp()
    fireEvent.click(button('הוספת תזכורת'))
    fireEvent.change(screen.getByLabelText(/נושא/), { target: { value: 'חדשה' } })
    fireEvent.click(button('שמירה'))
    await settleHistory()
    advance(5 * MINUTE)
    expect(subject()).toBe('חדשה')
  })

  it('presents missed reminders one by one, keeping those not acknowledged', () => {
    seed('c', NOW - 1)
    seed('b', NOW - MINUTE)
    seed('a', NOW - MINUTE)
    const { unmount } = renderApp()
    expect(subject()).toBe('a')
    expect(popup()).toHaveTextContent('1 מתוך 3')
    acknowledge()
    expect(subject()).toBe('b')
    expect(popup()).toHaveTextContent('2 מתוך 3')
    expect(openDialogs()).toHaveLength(1)

    unmount()
    renderApp()
    expect(stored()).toEqual(['b', 'c'])
    expect(popup()).toHaveTextContent('1 מתוך 2')
    acknowledge()
    expect(subject()).toBe('c')
    expect(popup()).toHaveTextContent('2 מתוך 2')
    acknowledge()
    expect(popup()).toBeNull()
  })

  it('does not acknowledge the next reminder on a double press', () => {
    seed('a', NOW - 2)
    seed('b', NOW - 1)
    renderApp()
    acknowledge()
    fireEvent.click(button('הבנתי'))
    expect(subject()).toBe('b')
    expect(stored()).toEqual(['b'])
  })

  it('does not present a reminder deleted before its time', async () => {
    seed('a', NOW + MINUTE)
    renderApp()
    fireEvent.click(button('מחיקת התזכורת: a'))
    fireEvent.click(button('מחיקה'))
    await settleHistory()
    advance(2 * MINUTE)
    expect(popup()).toBeNull()
  })

  it.each(['cancel', 'close'])('is not dismissed by the browser event "%s"', (type) => {
    seed('a', NOW)
    renderApp()
    const dialog = popup() as HTMLDialogElement
    if (type === 'close') act(() => dialog.close())
    else fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(popup()).toBeInTheDocument()
    expect(stored()).toEqual(['a'])
  })
})

describe('lifecycle', () => {
  it('waits while hidden and presents on return', () => {
    seed('a', NOW + MINUTE)
    renderApp()
    setVisibility('hidden')
    advance(3 * MINUTE)
    expect(popup()).toBeNull()
    expect(stored()).toEqual(['a'])
    setVisibility('visible')
    expect(subject()).toBe('a')
  })

  it('notices a clock change within 30 seconds', () => {
    seed('a', NOW + 600 * MINUTE)
    renderApp()
    vi.setSystemTime(NOW + 601 * MINUTE)
    expect(popup()).toBeNull()
    advance(30_000)
    expect(subject()).toBe('a')
  })

  it('leaves no timer behind', () => {
    seed('a', NOW + MINUTE)
    const clear = vi.spyOn(globalThis, 'clearTimeout')
    const { unmount } = renderApp()
    unmount()
    expect(clear).toHaveBeenCalled()
    const reads = vi.spyOn(Storage.prototype, 'getItem')
    vi.advanceTimersByTime(5 * MINUTE)
    expect(reads).not.toHaveBeenCalled()
  })

  it('follows acknowledgements made in another window', () => {
    seed('a', NOW - 2)
    seed('b', NOW - 1)
    renderApp()
    remove('a')
    otherWindowChanged()
    expect(subject()).toBe('b')
    remove('b')
    otherWindowChanged()
    expect(popup()).toBeNull()
  })
})

describe('over another dialog', () => {
  it('keeps the form with its input and errors, showing one dialog at a time', async () => {
    seed('a', NOW + MINUTE)
    renderApp()
    fireEvent.click(button('הוספת תזכורת'))
    fireEvent.change(screen.getByLabelText(/נושא/), { target: { value: 'טיוטה' } })
    fireEvent.change(screen.getByLabelText(/תאריך יעד/), { target: { value: '' } })
    fireEvent.click(button('שמירה'))
    expect(screen.getByLabelText(/תאריך יעד/)).toHaveFocus()

    advance(MINUTE)
    expect(subject()).toBe('a')
    expect(openDialogs()).toHaveLength(1)

    acknowledge()
    expect(openDialogs()).toHaveLength(1)
    expect(screen.getByLabelText(/נושא/)).toHaveValue('טיוטה')
    expect(screen.getByLabelText(/תאריך יעד/)).toHaveAccessibleDescription(
      'יש לבחור תאריך ושעה תקינים',
    )
    expect(screen.getByLabelText(/תאריך יעד/)).toHaveFocus()

    fireEvent.change(screen.getByLabelText(/תאריך יעד/), { target: { value: '2027-01-05' } })
    fireEvent.click(button('שמירה'))
    await settleHistory()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('listitem')).toHaveTextContent('טיוטה')
  })

  it('keeps the form when the back button is pressed meanwhile', async () => {
    seed('a', NOW + MINUTE)
    renderApp()
    fireEvent.click(button('הוספת תזכורת'))
    fireEvent.change(screen.getByLabelText(/נושא/), { target: { value: 'טיוטה' } })
    advance(MINUTE)
    history.back()
    await settleHistory()
    expect(subject()).toBe('a')
    acknowledge()
    expect(screen.getByLabelText(/נושא/)).toHaveValue('טיוטה')

    fireEvent.click(button('ביטול'))
    await settleHistory()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(history.state).toBeNull()
  })

  it('returns to the pending deletion of another reminder', () => {
    seed('a', NOW + MINUTE)
    seed('b', NOW + 60 * MINUTE)
    renderApp()
    fireEvent.click(button('מחיקת התזכורת: b'))
    advance(MINUTE)
    acknowledge()
    expect(screen.getByRole('dialog', { name: 'מחיקת תזכורת' })).toBeInTheDocument()
    fireEvent.click(button('מחיקה'))
    expect(stored()).toEqual([])
  })

  it('drops the pending deletion of the very reminder that is presented', async () => {
    seed('a', NOW + MINUTE)
    renderApp()
    fireEvent.click(button('מחיקת התזכורת: a'))
    advance(MINUTE)
    await settleHistory()
    expect(subject()).toBe('a')
    expect(document.querySelectorAll('dialog')).toHaveLength(1)
    acknowledge()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(button('הוספת תזכורת')).toHaveFocus()
  })
})

describe('storage failures', () => {
  it('stays open with an error when deleting fails, and allows another attempt', () => {
    seed('a', NOW)
    renderApp()
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    acknowledge()
    expect(within(popup()!).getByRole('alert')).toHaveTextContent('המחיקה נכשלה. נסו שוב')
    expect(stored()).toEqual(['a'])
    setItem.mockRestore()
    acknowledge()
    expect(popup()).toBeNull()
    expect(stored()).toEqual([])
  })

  it('keeps the reminder on screen while the storage is temporarily blocked', () => {
    seed('a', NOW)
    renderApp()
    const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    advance(31_000)
    acknowledge()
    expect(within(popup()!).getByRole('alert')).toBeInTheDocument()
    blocked.mockRestore()
    acknowledge()
    expect(popup()).toBeNull()
  })

  it('gives way to the reset when the data is corrupt', () => {
    seed('a', NOW)
    renderApp()
    localStorage.setItem(STORAGE_KEY, '{oops')
    acknowledge()
    expect(popup()).toBeNull()
    expect(button('איפוס התזכורות')).toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{oops')
  })
})
