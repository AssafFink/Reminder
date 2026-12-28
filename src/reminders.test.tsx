import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { add, list, STORAGE_KEY } from './storage/reminderRepository'

const NOW = new Date(2027, 0, 4, 10, 0).getTime()
const HOUR = 3_600_000

const renderApp = () =>
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const seed = (id: string, subject: string, dueAt = NOW + HOUR) =>
  add({ id, subject, dueAt, notifiedAt: null })
const stored = () => {
  const result = list()
  return result.ok ? result.reminders.map((reminder) => reminder.subject) : result.error
}
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
const failWrites = () =>
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})

describe('adding a reminder', () => {
  const openForm = () => fireEvent.click(button('הוספת תזכורת'))

  it('opens with an empty subject, the default time and focus on the subject', () => {
    renderApp()
    openForm()
    expect(screen.getByLabelText(/נושא/)).toHaveValue('')
    expect(screen.getByLabelText(/נושא/)).toHaveFocus()
    expect(screen.getByLabelText(/תאריך יעד/)).toHaveValue('2027-01-04')
    expect(screen.getByLabelText(/שעת יעד/)).toHaveValue('10:05')
  })

  it('saves, updates the sorted list, and survives reopening', async () => {
    seed('later', 'מאוחרת', NOW + 5 * HOUR)
    const { unmount } = renderApp()
    openForm()
    type(/נושא/, '  לקנות מצרכים ')
    fireEvent.click(button('שמירה'))
    await dialogClosed()

    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(2)
    expect(cards[0]).toHaveTextContent('לקנות מצרכים')
    expect(cards[0]).toHaveTextContent('04.01.2027')
    expect(cards[0]).toHaveTextContent('10:05')
    expect(button('הוספת תזכורת')).toHaveFocus()

    unmount()
    renderApp()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('saves once on repeated presses', async () => {
    renderApp()
    openForm()
    type(/נושא/, 'פעם אחת')
    const save = button('שמירה')
    fireEvent.click(save)
    fireEvent.click(save)
    await dialogClosed()
    expect(stored()).toEqual(['פעם אחת'])
  })

  it('shows field errors together and focuses the first one', () => {
    renderApp()
    openForm()
    type(/נושא/, '   ')
    type(/תאריך יעד/, '')
    fireEvent.click(button('שמירה'))
    expect(screen.getByLabelText(/נושא/)).toHaveAccessibleDescription('יש להזין נושא')
    expect(screen.getByLabelText(/נושא/)).toHaveFocus()
    expect(screen.getByLabelText(/תאריך יעד/)).toHaveAccessibleDescription(
      'יש לבחור תאריך ושעה תקינים',
    )
    expect(stored()).toEqual([])

    type(/נושא/, 'א'.repeat(201))
    expect(screen.queryByText('יש להזין נושא')).toBeNull()
    fireEvent.click(button('שמירה'))
    expect(screen.getByText('הנושא יכול להכיל עד 200 תווים')).toBeInTheDocument()
  })

  it('rejects a time that passed while the form was open', () => {
    renderApp()
    openForm()
    type(/נושא/, 'איחור')
    vi.setSystemTime(NOW + HOUR)
    fireEvent.click(button('שמירה'))
    expect(screen.getByText('יש לבחור מועד עתידי')).toBeInTheDocument()
    expect(screen.getByLabelText(/תאריך יעד/)).toBeInvalid()
    expect(stored()).toEqual([])
    type(/תאריך יעד/, '2027-01-05')
    expect(screen.queryByText('יש לבחור מועד עתידי')).toBeNull()
  })

  it('keeps the input when saving fails, and allows another attempt', async () => {
    renderApp()
    openForm()
    type(/נושא/, 'חשוב')
    const setItem = failWrites()
    fireEvent.click(button('שמירה'))
    expect(screen.getByRole('alert')).toHaveTextContent('השמירה נכשלה. נסו שוב')
    expect(screen.getByLabelText(/נושא/)).toHaveValue('חשוב')
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    setItem.mockRestore()
    fireEvent.click(button('שמירה'))
    await dialogClosed()
    expect(stored()).toEqual(['חשוב'])
  })

  it.each([
    ['cancel', () => fireEvent.click(button('ביטול'))],
    ['the back icon', () => fireEvent.click(button('חזרה'))],
    ['the device back button', () => history.back()],
    ['Escape', () => fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))],
  ])('closes without saving on %s', async (_name, close) => {
    renderApp()
    openForm()
    type(/נושא/, 'לא לשמור')
    close()
    await dialogClosed()
    expect(stored()).toEqual([])
    expect(history.state).toBeNull()
    openForm()
    expect(screen.getByLabelText(/נושא/)).toHaveValue('')
  })

  it('goes back once even when closed twice', async () => {
    const back = vi.spyOn(history, 'back')
    renderApp()
    openForm()
    const cancel = button('ביטול')
    fireEvent.click(cancel)
    fireEvent.click(cancel)
    await dialogClosed()
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('leaves a history entry that remained after a reload', async () => {
    history.pushState({ dialog: true }, '')
    const back = vi.spyOn(history, 'back')
    renderApp()
    await waitFor(() => expect(history.state).toBeNull())
    expect(back).toHaveBeenCalledTimes(1)
    openForm()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('requests persistent storage once, ignoring a refusal', async () => {
    const persist = vi.fn().mockRejectedValue(new Error('no'))
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist } })
    renderApp()
    for (const subject of ['א', 'ב']) {
      openForm()
      type(/נושא/, subject)
      fireEvent.click(button('שמירה'))
      await dialogClosed()
    }
    vi.unstubAllGlobals()
    expect(persist).toHaveBeenCalledTimes(1)
    expect(stored()).toHaveLength(2)
  })

  it('does not overwrite a reminder saved by another window', async () => {
    renderApp()
    openForm()
    seed('other', 'מחלון אחר')
    type(/נושא/, 'מכאן')
    fireEvent.click(button('שמירה'))
    await dialogClosed()
    expect(stored()).toEqual(['מכאן', 'מחלון אחר'])
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })
})

describe('deleting a reminder', () => {
  const askToDelete = (subject: string) => fireEvent.click(button(`מחיקת התזכורת: ${subject}`))

  it('removes only the chosen reminder, and ends with the empty state', async () => {
    seed('a', 'ראשונה')
    seed('b', 'שנייה')
    renderApp()
    askToDelete('ראשונה')
    expect(screen.getByRole('dialog', { name: 'מחיקת תזכורת' })).toHaveTextContent(
      'האם למחוק את התזכורת?',
    )
    expect(button('ביטול')).toHaveFocus()
    fireEvent.click(button('מחיקה'))
    await dialogClosed()
    expect(stored()).toEqual(['שנייה'])
    expect(button('הוספת תזכורת')).toHaveFocus()

    askToDelete('שנייה')
    fireEvent.click(button('מחיקה'))
    await dialogClosed()
    expect(screen.getByText('אין לך תזכורות כרגע')).toBeInTheDocument()
  })

  it('changes nothing on cancel and returns focus to the card', async () => {
    seed('a', 'נשארת')
    renderApp()
    askToDelete('נשארת')
    fireEvent.click(button('ביטול'))
    await dialogClosed()
    expect(stored()).toEqual(['נשארת'])
    expect(button('מחיקת התזכורת: נשארת')).toHaveFocus()
  })

  it('stays open with an error when deleting fails', () => {
    seed('a', 'עקשנית')
    renderApp()
    askToDelete('עקשנית')
    failWrites()
    fireEvent.click(button('מחיקה'))
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
      'המחיקה נכשלה. נסו שוב',
    )
    expect(stored()).toEqual(['עקשנית'])
  })
})

describe('storage states', () => {
  it('resets corrupt data only after confirmation, and then works', async () => {
    localStorage.setItem(STORAGE_KEY, '{oops')
    renderApp()
    expect(screen.getByText('לא ניתן לקרוא את התזכורות השמורות')).toBeInTheDocument()
    expect(button('הוספת תזכורת')).toBeDisabled()

    fireEvent.click(button('איפוס התזכורות'))
    fireEvent.click(button('ביטול'))
    await dialogClosed()
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{oops')

    fireEvent.click(button('איפוס התזכורות'))
    fireEvent.click(button('איפוס'))
    await dialogClosed()
    expect(button('הוספת תזכורת')).toBeEnabled()
    expect(button('הוספת תזכורת')).toHaveFocus()

    fireEvent.click(button('הוספת תזכורת'))
    type(/נושא/, 'התחלה חדשה')
    fireEvent.click(button('שמירה'))
    await dialogClosed()
    expect(stored()).toEqual(['התחלה חדשה'])
  })

  it('explains blocked storage without offering a reset', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    renderApp()
    expect(screen.getByText('לא ניתן לגשת לתזכורות השמורות במכשיר')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'איפוס התזכורות' })).toBeNull()
  })

  it('follows changes made by another window', () => {
    renderApp()
    seed('a', 'מחלון אחר')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' })))
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY })))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('shows markup in a subject as plain text', () => {
    seed('a', '<img src=x onerror=alert(1)>')
    const { container } = renderApp()
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
