import { describe, expect, it } from 'vitest'
import { defaultDueFields, formatDate, formatTime, parseLocalDateTime } from './dateTime'
import { validateDraft } from './draft'
import { sortReminders, validateSubject } from './reminder'

const at = (...parts: [number, number, number, number, number, number?]) =>
  new Date(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5] ?? 0).getTime()

describe('test environment', () => {
  it('runs in the Israeli time zone', () => {
    expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(-120)
  })
})

describe('validateSubject', () => {
  it.each([
    ['', 'empty'],
    ['  \n ', 'empty'],
    ['א'.repeat(200), null],
    [` ${'א'.repeat(200)} `, null],
    ['א'.repeat(201), 'too-long'],
    ['😀'.repeat(200), null],
  ])('checks %j', (subject, expected) => {
    expect(validateSubject(subject)).toBe(expected)
  })
})

describe('defaultDueFields', () => {
  it('adds exactly five minutes on a whole minute', () => {
    expect(defaultDueFields(at(2027, 1, 4, 10, 0))).toEqual({ date: '2027-01-04', time: '10:05' })
  })
  it('rounds up to a whole minute', () => {
    expect(defaultDueFields(at(2027, 1, 4, 10, 0, 1)).time).toBe('10:06')
  })
  it('crosses midnight and the end of the year', () => {
    expect(defaultDueFields(at(2027, 12, 31, 23, 57))).toEqual({
      date: '2028-01-01',
      time: '00:02',
    })
  })
})

describe('parseLocalDateTime', () => {
  it('returns the absolute moment', () => {
    expect(parseLocalDateTime('2027-01-04', '15:00')).toBe(Date.parse('2027-01-04T13:00:00Z'))
  })
  it.each([
    ['2027-02-31', '10:00'],
    ['2027-01-04', '24:00'],
    ['0050-01-01', '10:00'],
    ['', '10:00'],
    ['2027-01-04', ''],
  ])('rejects %s %s', (date, time) => {
    expect(parseLocalDateTime(date, time)).toBeNull()
  })
  it('rejects the hour skipped when daylight saving starts', () => {
    expect(parseLocalDateTime('2027-03-26', '02:30')).toBeNull()
    expect(parseLocalDateTime('2027-03-26', '03:00')).not.toBeNull()
  })
  it('chooses the earlier of a repeated hour when daylight saving ends', () => {
    expect(parseLocalDateTime('2027-10-31', '01:30')).toBe(Date.parse('2027-10-30T22:30:00Z'))
  })
})

describe('validateDraft', () => {
  const now = at(2027, 1, 4, 10, 0)
  const draft = { subject: ' רופא ', date: '2027-01-04', time: '10:01' }

  it('trims the subject and returns the moment', () => {
    expect(validateDraft(draft, now)).toEqual({
      ok: true,
      subject: 'רופא',
      dueAt: at(2027, 1, 4, 10, 1),
    })
  })
  it('requires a moment strictly in the future', () => {
    expect(validateDraft({ ...draft, time: '10:00' }, now)).toEqual({
      ok: false,
      errors: { time: 'past' },
    })
  })
  it('reports all errors together', () => {
    expect(validateDraft({ subject: '', date: '', time: '' }, now)).toEqual({
      ok: false,
      errors: { subject: 'empty', date: 'missing', time: 'missing' },
    })
  })
})

describe('display and order', () => {
  it('formats two-digit dates and a 24-hour clock', () => {
    expect(formatDate(at(2027, 1, 4, 0, 5))).toBe('04.01.2027')
    expect(formatTime(at(2027, 1, 4, 0, 5))).toBe('00:05')
    expect(formatTime(at(2027, 1, 4, 18, 30))).toBe('18:30')
  })
  it('sorts by due time and then by id', () => {
    const make = (id: string, dueAt: number) => ({ id, subject: 'x', dueAt, notifiedAt: null })
    const sorted = sortReminders([make('b', 2), make('c', 1), make('a', 2)])
    expect(sorted.map((reminder) => reminder.id)).toEqual(['c', 'a', 'b'])
  })
})
