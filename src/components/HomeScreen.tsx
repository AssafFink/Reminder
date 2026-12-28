import '../styles/home.css'
import { BellIcon, PlusIcon } from './icons'

export function HomeScreen() {
  return (
    <main className="home">
      <header className="home__header">
        <BellIcon size={48} />
        <h1>התזכורות שלי</h1>
      </header>

      {/* The add dialog arrives in Milestone 2; until then the button has no action. */}
      <button type="button" className="button button--primary">
        <PlusIcon size={28} />
        הוספת תזכורת
      </button>

      <section className="home__list" aria-label="רשימת התזכורות">
        <p className="home__empty">אין לך תזכורות כרגע</p>
      </section>
    </main>
  )
}
