import { useEffect, useRef, useState } from 'react'
import { validateDraft, type DraftErrors, type ReminderDraft } from '../domain/draft'
import type { Reminder } from '../domain/reminder'
import * as repository from '../storage/reminderRepository'

export type RemindersState =
  | { status: 'ready'; reminders: Reminder[] }
  | { status: 'corrupt' }
  | { status: 'unavailable' }

export type CreateResult =
  | { ok: true }
  | { ok: false; reason: 'invalid'; errors: DraftErrors }
  | { ok: false; reason: 'save-failed' }

function load(): RemindersState {
  const result = repository.list()
  if (result.ok) return { status: 'ready', reminders: result.reminders }
  return { status: result.error === 'corrupt' ? 'corrupt' : 'unavailable' }
}

/** Best effort: a refusal or missing support changes nothing for the user. */
function requestPersistentStorage() {
  try {
    navigator.storage?.persist?.().catch(() => {})
  } catch {
    // Not supported.
  }
}

export function useReminders() {
  const [state, setState] = useState(load)
  const persistRequested = useRef(false)

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      // The key is null when another window cleared the whole storage.
      if (event.key === repository.STORAGE_KEY || event.key === null) setState(load())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  /** The list changes only after a successful write. */
  function apply(result: repository.StorageResult): boolean {
    if (result.ok) setState({ status: 'ready', reminders: result.reminders })
    else if (result.error === 'corrupt') setState({ status: 'corrupt' })
    return result.ok
  }

  function create(draft: ReminderDraft): CreateResult {
    const validated = validateDraft(draft, Date.now())
    if (!validated.ok) return { ok: false, reason: 'invalid', errors: validated.errors }

    const saved = apply(
      repository.add({
        id: crypto.randomUUID(),
        subject: validated.subject,
        dueAt: validated.dueAt,
        notifiedAt: null,
      }),
    )
    if (!saved) return { ok: false, reason: 'save-failed' }

    if (!persistRequested.current) {
      persistRequested.current = true
      requestPersistentStorage()
    }
    return { ok: true }
  }

  return {
    state,
    create,
    remove: (id: string) => apply(repository.remove(id)),
    reset: () => apply(repository.reset()),
  }
}
