import type { ReactNode, RefObject } from 'react'
import type { RemindersState } from '../hooks/useReminders'
import { STORAGE_CORRUPT, STORAGE_UNAVAILABLE } from '../messages'
import '../styles/home.css'
import { BellIcon, PlusIcon } from './icons'
import { ReminderCard } from './ReminderCard'

type HomeScreenProps = {
  state: RemindersState
  banner: ReactNode
  addButtonRef: RefObject<HTMLButtonElement | null>
  // Each handler receives the pressed button, so focus can return to it.
  onAdd: (opener: HTMLElement) => void
  onDelete: (id: string, opener: HTMLElement) => void
  onReset: (opener: HTMLElement) => void
}

export function HomeScreen({
  state,
  banner,
  addButtonRef,
  onAdd,
  onDelete,
  onReset,
}: HomeScreenProps) {
  return (
    <main className="home">
      <header className="home__header">
        <BellIcon size={48} />
        <h1>התזכורות שלי</h1>
      </header>

      {banner}

      <button
        ref={addButtonRef}
        type="button"
        className="button button--primary"
        disabled={state.status === 'corrupt'}
        onClick={(event) => onAdd(event.currentTarget)}
      >
        <PlusIcon size={28} />
        הוספת תזכורת
      </button>

      <section className="home__list" aria-label="רשימת התזכורות">
        {state.status === 'unavailable' && (
          <p className="home__message" role="alert">
            {STORAGE_UNAVAILABLE}
          </p>
        )}
        {state.status === 'corrupt' && (
          <>
            <p className="home__message" role="alert">
              {STORAGE_CORRUPT}
            </p>
            <button
              type="button"
              className="button button--secondary"
              onClick={(event) => onReset(event.currentTarget)}
            >
              איפוס התזכורות
            </button>
          </>
        )}
        {state.status === 'ready' && state.reminders.length === 0 && (
          <p className="home__message">אין לך תזכורות כרגע</p>
        )}
        {state.status === 'ready' && state.reminders.length > 0 && (
          <ul className="home__cards">
            {state.reminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onDelete={(opener) => onDelete(reminder.id, opener)}
              />
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
