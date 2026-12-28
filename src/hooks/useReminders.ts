import { useEffect, useRef, useState } from 'react'
import { validateDraft, type DraftErrors, type ReminderDraft } from '../domain/draft'
import type { Reminder } from '../domain/reminder'
import { acknowledgeInRound, updateRound, type Round } from '../domain/round'
import { createBackgroundNotifier } from '../notifications/backgroundNotifier'
import { closeReminder } from '../notifications/systemNotifications'
import { MAX_DELAY, nextDelay, startScheduler } from '../scheduler/reminderScheduler'
import * as repository from '../storage/reminderRepository'

export type RemindersState =
  | { status: 'ready'; reminders: Reminder[] }
  | { status: 'corrupt' }
  | { status: 'unavailable' }

/** The due reminder on screen, and its place in the current round. */
export type DueReminder = { reminder: Reminder; position: number; total: number }

type View = { list: RemindersState; round: Round | null }

export type CreateResult =
  | { ok: true }
  | { ok: false; reason: 'invalid'; errors: DraftErrors }
  | { ok: false; reason: 'save-failed' }

function load(): RemindersState {
  const result = repository.list()
  if (result.ok) return { status: 'ready', reminders: result.reminders }
  return { status: result.error === 'corrupt' ? 'corrupt' : 'unavailable' }
}

function currentDue({ list, round }: View): DueReminder | null {
  if (list.status !== 'ready' || !round) return null
  const reminder = list.reminders.find(({ id }) => id === round.queue[0])
  if (!reminder) return null
  return {
    reminder,
    position: round.acknowledged + 1,
    total: round.acknowledged + round.queue.length,
  }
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
  const [view, setView] = useState<View>(() => ({ list: load(), round: null }))
  // The scheduler runs outside rendering, so it needs the latest view.
  const latest = useRef(view)
  const scheduler = useRef<ReturnType<typeof startScheduler> | null>(null)
  const persistRequested = useRef(false)
  // Remembers what was sent, so it must outlive the effect.
  const [notify] = useState(createBackgroundNotifier)

  useEffect(() => {
    /** Re-reads the storage, so a reminder deleted meanwhile is never presented. */
    function check(): number | null {
      const { round } = latest.current
      const list = load()
      // A temporary failure must not take away a reminder that is already on screen.
      if (list.status === 'unavailable' && round) return MAX_DELAY

      const now = Date.now()
      const reminders = list.status === 'ready' ? list.reminders : []
      const isVisible = document.visibilityState === 'visible'
      latest.current = { list, round: updateRound(round, reminders, now, isVisible) }
      setView(latest.current)
      if (!isVisible) notify(reminders, now)
      return list.status === 'unavailable' ? MAX_DELAY : nextDelay(reminders, now)
    }

    const { run, stop } = (scheduler.current = startScheduler(check))
    const onStorage = (event: StorageEvent) => {
      // The key is null when another window cleared the whole storage.
      if (event.key === repository.STORAGE_KEY || event.key === null) run()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      stop()
    }
  }, [notify])

  /** The list changes only after a successful write. */
  function apply(result: repository.StorageResult): boolean {
    if (result.ok || result.error === 'corrupt') scheduler.current?.run()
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

  /** Deletes a due reminder that the user confirmed, and moves on to the next one. */
  function acknowledge(id: string): boolean {
    const result = repository.remove(id)
    const { list, round } = latest.current
    if (result.ok && round) latest.current = { list, round: acknowledgeInRound(round, id) }
    if (result.ok) void closeReminder(id)
    return apply(result)
  }

  return {
    state: view.list,
    due: currentDue(view),
    create,
    acknowledge,
    remove: (id: string) => apply(repository.remove(id)),
    reset: () => apply(repository.reset()),
  }
}
