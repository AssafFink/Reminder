import { describe, expect, it } from 'vitest'
import type { Reminder } from './reminder'
import { acknowledgeInRound, updateRound } from './round'

const NOW = 1_000_000
const at = (id: string, dueAt: number): Reminder => ({ id, subject: id, dueAt, notifiedAt: null })

describe('updateRound', () => {
  it('starts with everything due, including this very moment, in the given order', () => {
    const reminders = [at('a', NOW - 5), at('b', NOW), at('c', NOW), at('later', NOW + 1)]
    expect(updateRound(null, reminders, NOW, true)).toEqual({
      acknowledged: 0,
      queue: ['a', 'b', 'c'],
    })
  })

  it('does not start when nothing is due or when not allowed', () => {
    expect(updateRound(null, [at('a', NOW + 1)], NOW, true)).toBeNull()
    expect(updateRound(null, [at('a', NOW)], NOW, false)).toBeNull()
  })

  it('leaves a reminder that became due meanwhile for the next round', () => {
    const round = { acknowledged: 1, queue: ['b'] }
    expect(updateRound(round, [at('b', NOW - 5), at('new', NOW)], NOW, true)).toEqual(round)
    const finished = acknowledgeInRound(round, 'b')
    expect(updateRound(finished, [at('new', NOW)], NOW, true)).toEqual({
      acknowledged: 0,
      queue: ['new'],
    })
  })

  it('drops reminders deleted elsewhere, on screen or waiting', () => {
    const round = { acknowledged: 0, queue: ['a', 'b', 'c'] }
    expect(updateRound(round, [at('b', NOW)], NOW, true)).toEqual({ acknowledged: 0, queue: ['b'] })
  })

  it('drops reminders that are no longer due after the clock moved back', () => {
    expect(updateRound({ acknowledged: 0, queue: ['a'] }, [at('a', NOW)], NOW - 1, true)).toBeNull()
  })

  it('continues an existing round even when a new one may not start', () => {
    const round = { acknowledged: 0, queue: ['a'] }
    expect(updateRound(round, [at('a', NOW)], NOW, false)).toEqual(round)
  })
})

describe('acknowledgeInRound', () => {
  it('counts each reminder once', () => {
    const next = acknowledgeInRound({ acknowledged: 0, queue: ['a', 'b'] }, 'a')
    expect(next).toEqual({ acknowledged: 1, queue: ['b'] })
    expect(acknowledgeInRound(next, 'a')).toEqual(next)
  })
})
