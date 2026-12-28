import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Reminder } from '../domain/reminder'
import { MAX_DELAY, nextDelay, startScheduler } from './reminderScheduler'

const NOW = 1_000_000
const at = (dueAt: number): Reminder => ({ id: String(dueAt), subject: 'x', dueAt, notifiedAt: null })

describe('nextDelay', () => {
  it('is the time to the nearest future reminder, up to the maximum', () => {
    expect(nextDelay([], NOW)).toBeNull()
    expect(nextDelay([at(NOW - 5), at(NOW + 700), at(NOW + 900)], NOW)).toBe(700)
    expect(nextDelay([at(NOW + 10 * MAX_DELAY)], NOW)).toBe(MAX_DELAY)
    expect(nextDelay([at(NOW - 5), at(NOW)], NOW)).toBe(MAX_DELAY)
  })
})

describe('startScheduler', () => {
  beforeEach(() => void vi.useFakeTimers())

  it('checks immediately and again after the returned delay', () => {
    const check = vi.fn<() => number | null>().mockReturnValueOnce(500).mockReturnValue(null)
    const { stop } = startScheduler(check)
    expect(check).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(499)
    expect(check).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(check).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
    stop()
  })

  it('checks on every return to activity, with a single timer, until stopped', () => {
    const check = vi.fn(() => 1000)
    const { run, stop } = startScheduler(check)
    run()
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pageshow'))
    window.dispatchEvent(new Event('focus'))
    expect(check).toHaveBeenCalledTimes(5)
    expect(vi.getTimerCount()).toBe(1)

    stop()
    expect(vi.getTimerCount()).toBe(0)
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pageshow'))
    window.dispatchEvent(new Event('focus'))
    expect(check).toHaveBeenCalledTimes(5)
  })
})
