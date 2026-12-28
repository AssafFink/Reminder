import { describe, expect, it, vi } from 'vitest'
import { add, list, markNotified, remove, reset, STORAGE_KEY } from './reminderRepository'

const make = (id: string, dueAt = 1_800_000_000_000) => ({
  id,
  subject: `נושא ${id}`,
  dueAt,
  notifiedAt: null,
})
const store = (value: unknown) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value))

describe('reading and writing', () => {
  it('starts empty and keeps sorted reminders, including equal due times', () => {
    expect(list()).toEqual({ ok: true, reminders: [] })
    add(make('b'))
    add(make('a'))
    add(make('c', 1))
    expect(list()).toEqual({
      ok: true,
      reminders: [make('c', 1), make('a'), make('b')],
    })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).schemaVersion).toBe(1)
  })

  it('removes only the given reminder', () => {
    add(make('a'))
    add(make('b'))
    expect(remove('a')).toEqual({ ok: true, reminders: [make('b')] })
  })

  it('treats removing a missing reminder as success, without writing', () => {
    add(make('a'))
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    expect(remove('gone')).toEqual({ ok: true, reminders: [make('a')] })
    expect(setItem).not.toHaveBeenCalled()
  })

  it('marks only the given reminder as notified', () => {
    add(make('a'))
    add(make('b'))
    expect(markNotified('b', 5).ok).toBe(true)
    expect(list()).toEqual({ ok: true, reminders: [make('a'), { ...make('b'), notifiedAt: 5 }] })
  })

  it('does not bring back a deleted reminder when marking it', () => {
    add(make('a'))
    markNotified('gone', 5)
    expect(list()).toEqual({ ok: true, reminders: [make('a')] })
  })
})

describe('corrupt data', () => {
  const valid = make('a')
  it.each([
    ['broken JSON', '{oops'],
    ['null', 'null'],
    ['an unknown schema', JSON.stringify({ schemaVersion: 2, reminders: [] })],
    ['a missing list', JSON.stringify({ schemaVersion: 1 })],
    ['an empty subject', JSON.stringify({ schemaVersion: 1, reminders: [{ ...valid, subject: ' ' }] })],
    ['a bad time', JSON.stringify({ schemaVersion: 1, reminders: [valid, { ...valid, id: 'b', dueAt: '1' }] })],
    ['a time beyond Date', JSON.stringify({ schemaVersion: 1, reminders: [{ ...valid, dueAt: 1e300 }] })],
    ['a duplicate id', JSON.stringify({ schemaVersion: 1, reminders: [valid, valid] })],
  ])('reports %s and never overwrites it', (_name, json) => {
    localStorage.setItem(STORAGE_KEY, json)
    const corrupt = { ok: false, error: 'corrupt' }
    expect(list()).toEqual(corrupt)
    expect(add(make('n'))).toEqual(corrupt)
    expect(remove('a')).toEqual(corrupt)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(json)
  })

  it('resets only its own key', () => {
    localStorage.setItem('other', 'kept')
    localStorage.setItem(STORAGE_KEY, '{oops')
    expect(reset()).toEqual({ ok: true, reminders: [] })
    expect(list()).toEqual({ ok: true, reminders: [] })
    expect(localStorage.getItem('other')).toBe('kept')
  })

  it('does not reset data that is valid again', () => {
    store({ schemaVersion: 1, reminders: [valid] })
    expect(reset()).toEqual({ ok: true, reminders: [valid] })
  })
})

describe('storage failures', () => {
  it('reports blocked access without offering it as corrupt', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(list()).toEqual({ ok: false, error: 'unavailable' })
    expect(add(make('a'))).toEqual({ ok: false, error: 'unavailable' })
    expect(reset()).toEqual({ ok: false, error: 'unavailable' })
  })

  it('reports a full storage and keeps the previous data', () => {
    add(make('a'))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(add(make('b'))).toEqual({ ok: false, error: 'write-failed' })
    expect(list()).toEqual({ ok: true, reminders: [make('a')] })
  })
})
