import { formatDate, formatTime } from '../domain/dateTime'
import type { Reminder } from '../domain/reminder'
import { CalendarIcon, ClockIcon, TrashIcon } from './icons'

type ReminderCardProps = {
  reminder: Reminder
  onDelete: (opener: HTMLElement) => void
}

export function ReminderCard({ reminder, onDelete }: ReminderCardProps) {
  return (
    <li className="card">
      <div className="card__details">
        <h3>{reminder.subject}</h3>
        <p className="card__due">
          <CalendarIcon />
          <span dir="ltr">{formatDate(reminder.dueAt)}</span>
        </p>
        <p className="card__due">
          <ClockIcon />
          <span dir="ltr">{formatTime(reminder.dueAt)}</span>
        </p>
      </div>
      <button
        type="button"
        className="icon-button"
        aria-label={`מחיקת התזכורת: ${reminder.subject}`}
        onClick={(event) => onDelete(event.currentTarget)}
      >
        <TrashIcon size={32} />
      </button>
    </li>
  )
}
