import type { Reminder } from './reminder'

/** The due reminders being presented one after the other. Held in memory only. */
export type Round = {
  acknowledged: number
  /** Ids, earliest first; the first one is on screen. */
  queue: string[]
}

/**
 * Drops reminders that no longer exist or are not due, and starts a new round only when
 * none is in progress. Expects sorted reminders.
 */
export function updateRound(
  round: Round | null,
  reminders: readonly Reminder[],
  now: number,
  canStart: boolean,
): Round | null {
  const due = reminders.filter((reminder) => reminder.dueAt <= now).map(({ id }) => id)
  const queue = round ? round.queue.filter((id) => due.includes(id)) : []
  if (round && queue.length > 0) return { ...round, queue }
  return canStart && due.length > 0 ? { acknowledged: 0, queue: due } : null
}

export function acknowledgeInRound(round: Round, id: string): Round {
  if (!round.queue.includes(id)) return round
  return {
    acknowledged: round.acknowledged + 1,
    queue: round.queue.filter((queued) => queued !== id),
  }
}
