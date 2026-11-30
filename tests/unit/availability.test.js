/**
 * Unit tests for initiative capacity and date rules:
 * src/utils/availability.js and the enforcement in
 * src/services/registrationService.js.
 *
 *   npm run test:unit
 *
 * Runs in Node with the built-in test runner. Outside a browser the storage
 * module keeps data in memory, so each test starts from an empty list.
 */
import assert from 'node:assert/strict'
import { beforeEach, describe, test } from 'node:test'
import { addRegistration, getRegistrationCounts, getUserRegistrations, removeRegistration } from '../../src/services/registrationService.js'
import { getInitiativeById } from '../../src/data/initiatives.js'
import { STORAGE_KEYS, readJSON, writeJSON } from '../../src/services/storage.js'
import {
  cancelConfirmKey,
  compareEventDates,
  getAvailability,
  getCapacity,
  isPastEvent,
  localDateKey,
  nextRamadanDateKey,
  parseEventDate,
  relativeDateKey,
} from '../../src/utils/availability.js'

// Local dates/times on the device running the tests.
const at = (day, time = '12:00') => new Date(`${day}T${time}:00`)
const TODAY = '2026-12-12'
const NOW = at(TODAY)

const fixtures = {
  small: { id: 'small', date: '2026-12-20', volunteersNeeded: 3 },
  today: { id: 'today', date: TODAY, volunteersNeeded: 5 },
  past: { id: 'past', date: '2026-12-11', volunteersNeeded: 5 },
  noDate: { id: 'noDate', volunteersNeeded: 5 },
  badDate: { id: 'badDate', date: '2026-02-30', volunteersNeeded: 5 },
  noCapacity: { id: 'noCapacity', date: '2026-12-20' },
}
const findInitiative = (id) => fixtures[id] ?? null
const join = (userId, initiativeId, now = NOW) => addRegistration(userId, initiativeId, { now, findInitiative })
const stored = () => readJSON(STORAGE_KEYS.registrations, [])
const seed = (initiativeId, count) =>
  writeJSON(STORAGE_KEYS.registrations, [
    ...stored(),
    ...Array.from({ length: count }, (_, i) => ({ userId: `other-${initiativeId}-${i}`, initiativeId, joinedAt: NOW.toISOString() })),
  ])

beforeEach(() => writeJSON(STORAGE_KEYS.registrations, []))

describe('dates', () => {
  test('valid calendar dates are accepted and normalised', () => {
    assert.equal(parseEventDate('2026-12-12'), '2026-12-12')
    assert.equal(parseEventDate(' 2026-12-12 '), '2026-12-12')
    assert.equal(parseEventDate('2028-02-29'), '2028-02-29') // leap year
  })

  test('missing, malformed and impossible dates are rejected without throwing', () => {
    for (const value of [undefined, null, '', 'soon', '12/12/2026', '2026-1-5', '2026-12-12T10:00', 20261212, new Date(), {}]) {
      assert.equal(parseEventDate(value), null, String(value))
    }
    for (const value of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '2026-04-31']) {
      assert.equal(parseEventDate(value), null, value)
    }
  })

  test("today's date uses local time, not UTC", () => {
    assert.equal(localDateKey(at('2026-12-12', '00:00')), '2026-12-12')
    assert.equal(localDateKey(at('2026-12-12', '23:59')), '2026-12-12')
    assert.equal(localDateKey(at('2027-01-05', '08:30')), '2027-01-05')
  })

  test('an initiative dated today is not past, all day long', () => {
    assert.equal(isPastEvent(TODAY, at(TODAY, '00:00')), false)
    assert.equal(isPastEvent(TODAY, at(TODAY, '23:59')), false)
  })

  test('past and future dates', () => {
    assert.equal(isPastEvent('2026-12-11', NOW), true)
    assert.equal(isPastEvent('2025-12-12', NOW), true)
    assert.equal(isPastEvent('2026-12-13', NOW), false)
    assert.equal(isPastEvent('2026-12-11', at('2026-12-11', '23:59')), false)
    assert.equal(isPastEvent('2026-12-11', at('2026-12-12', '00:00')), true)
  })

  test('missing or invalid dates are never treated as past', () => {
    for (const value of [undefined, null, '', 'yesterday', '2020-02-30']) assert.equal(isPastEvent(value, NOW), false)
  })
})

describe('capacity and available spots', () => {
  test('capacity is a positive whole number, otherwise no limit', () => {
    assert.equal(getCapacity({ volunteersNeeded: 40 }), 40)
    for (const value of [0, -2, 2.5, '40', null, undefined, NaN]) assert.equal(getCapacity({ volunteersNeeded: value }), null)
    assert.equal(getCapacity(null), null)
  })

  test('remaining spots = capacity - joined', () => {
    const initiative = { date: '2026-12-20', volunteersNeeded: 40 }
    assert.deepEqual(
      [0, 1, 39].map((joined) => getAvailability(initiative, joined, NOW).remaining),
      [40, 39, 1],
    )
    const open = getAvailability(initiative, 39, NOW)
    assert.equal(open.status, 'open')
    assert.equal(open.canJoin, true)
    assert.equal(open.isFull, false)
  })

  test('becomes full exactly at capacity and never goes negative', () => {
    const initiative = { date: '2026-12-20', volunteersNeeded: 3 }
    for (const joined of [3, 7]) {
      const availability = getAvailability(initiative, joined, NOW)
      assert.equal(availability.remaining, 0)
      assert.equal(availability.isFull, true)
      assert.equal(availability.status, 'full')
      assert.equal(availability.canJoin, false)
    }
  })

  test('bad joined counts are treated as zero', () => {
    for (const joined of [undefined, NaN, -4, Infinity]) {
      assert.equal(getAvailability({ date: '2026-12-20', volunteersNeeded: 3 }, joined, NOW).remaining, 3, String(joined))
    }
  })

  test('ended takes priority over full', () => {
    const availability = getAvailability({ date: '2026-12-11', volunteersNeeded: 3 }, 3, NOW)
    assert.equal(availability.status, 'ended')
    assert.equal(availability.hasEnded, true)
    assert.equal(availability.isFull, true)
  })

  test('no capacity limit: always open, remaining is null', () => {
    const availability = getAvailability({ date: '2026-12-20' }, 500, NOW)
    assert.equal(availability.remaining, null)
    assert.equal(availability.status, 'open')
  })

  test('missing or invalid date: not open yet ("unscheduled"), never "ended"', () => {
    for (const date of [undefined, null, '', 'not a date', '12/12/2026', '2026-02-30']) {
      const availability = getAvailability({ date, volunteersNeeded: 3 }, 0, NOW)
      assert.equal(availability.status, 'unscheduled', String(date))
      assert.equal(availability.canJoin, false)
      assert.equal(availability.hasValidDate, false)
      assert.equal(availability.hasEnded, false)
    }
    assert.equal(getAvailability({ volunteersNeeded: 3 }, 3, NOW).status, 'unscheduled') // wins over full
    assert.doesNotThrow(() => getAvailability(undefined, 0, NOW))
  })
})

describe('joining (registrationService)', () => {
  test('joining the last available spot succeeds and fills the initiative', () => {
    seed('small', 2)
    assert.deepEqual(join('me', 'small'), { ok: true })
    assert.equal(getRegistrationCounts().small, 3)
    assert.equal(getAvailability(fixtures.small, getRegistrationCounts().small, NOW).status, 'full')
  })

  test('joining a full initiative is refused and nothing is written', () => {
    seed('small', 3)
    const before = JSON.stringify(stored())
    assert.deepEqual(join('late', 'small'), { ok: false, error: 'full' })
    assert.equal(JSON.stringify(stored()), before)
  })

  test('many join attempts can never overbook', () => {
    const results = Array.from({ length: 10 }, (_, i) => join(`user-${i}`, 'small'))
    assert.equal(results.filter((result) => result.ok).length, 3)
    assert.equal(results.filter((result) => result.error === 'full').length, 7)
    assert.equal(getRegistrationCounts().small, 3)
  })

  test('repeated clicks by the same user create one registration', () => {
    const results = Array.from({ length: 5 }, () => join('me', 'small'))
    assert.equal(results[0].ok, true)
    assert.ok(results.slice(1).every((result) => result.error === 'alreadyJoined'))
    assert.equal(getUserRegistrations('me').length, 1)
  })

  test('an existing member is told "already joined", not "full"', () => {
    join('me', 'small')
    seed('small', 2)
    assert.deepEqual(join('me', 'small'), { ok: false, error: 'alreadyJoined' })
  })

  test('cancelling restores a spot that someone else can take', () => {
    seed('small', 2)
    join('me', 'small')
    assert.equal(join('next', 'small').error, 'full')
    assert.equal(removeRegistration('me', 'small').ok, true)
    assert.equal(getRegistrationCounts().small, 2)
    assert.equal(getAvailability(fixtures.small, getRegistrationCounts().small, NOW).remaining, 1)
    assert.deepEqual(join('next', 'small'), { ok: true })
  })

  test('joining a past initiative is refused and nothing is written', () => {
    assert.deepEqual(join('me', 'past'), { ok: false, error: 'ended' })
    assert.equal(stored().length, 0)
  })

  test('joining an initiative dated today is allowed (morning and late evening)', () => {
    assert.deepEqual(join('early', 'today', at(TODAY, '00:01')), { ok: true })
    assert.deepEqual(join('late', 'today', at(TODAY, '23:59')), { ok: true })
    assert.deepEqual(join('tomorrow', 'today', at('2026-12-13', '00:01')), { ok: false, error: 'ended' })
  })

  test('missing or invalid dates block joining (without crashing) and write nothing', () => {
    assert.deepEqual(join('me', 'noDate'), { ok: false, error: 'unscheduled' })
    assert.deepEqual(join('me', 'badDate'), { ok: false, error: 'unscheduled' })
    assert.equal(stored().length, 0)
  })

  test('a member of an initiative whose date became unknown is told "already joined"', () => {
    writeJSON(STORAGE_KEYS.registrations, [{ userId: 'me', initiativeId: 'noDate', joinedAt: NOW.toISOString() }])
    assert.deepEqual(join('me', 'noDate'), { ok: false, error: 'alreadyJoined' })
  })

  test('no capacity limit: joining is not limited', () => {
    seed('noCapacity', 100)
    assert.deepEqual(join('me', 'noCapacity'), { ok: true })
  })

  test('unknown initiatives cannot be joined', () => {
    assert.deepEqual(join('me', 'does-not-exist'), { ok: false, error: 'notFound' })
  })

  test('the joined time is recorded', () => {
    join('me', 'small')
    assert.equal(getUserRegistrations('me')[0].joinedAt, NOW.toISOString())
  })

  test('real data: digital-skills has 10 spots', () => {
    // Real capacity, but an explicit date: the loaded sample dates roll with the
    // machine's clock, so this test pins both "today" and the event date.
    const now = at('2026-11-30')
    const digitalSkills = { ...getInitiativeById('digital-skills'), date: '2027-02-20' }
    assert.equal(digitalSkills.volunteersNeeded, 10)
    const findReal = (id) => (id === 'digital-skills' ? digitalSkills : null)
    for (let i = 0; i < 10; i++) assert.equal(addRegistration(`v${i}`, 'digital-skills', { now, findInitiative: findReal }).ok, true)
    assert.deepEqual(addRegistration('v10', 'digital-skills', { now, findInitiative: findReal }), { ok: false, error: 'full' })
  })
})

describe('rolling dates (relativeDateKey)', () => {
  test('offsets from a normal day', () => {
    assert.equal(relativeDateKey(0, at('2026-11-30')), '2026-11-30')
    assert.equal(relativeDateKey(12, at('2026-11-30')), '2026-12-12')
    assert.equal(relativeDateKey(-10, at('2026-11-30')), '2026-11-20')
    assert.equal(relativeDateKey(96, at('2026-11-30')), '2027-03-06')
  })

  test('month and year boundaries', () => {
    assert.equal(relativeDateKey(1, at('2026-04-30')), '2026-05-01')
    assert.equal(relativeDateKey(1, at('2026-12-31')), '2027-01-01')
    assert.equal(relativeDateKey(-1, at('2027-01-01')), '2026-12-31')
    assert.equal(relativeDateKey(-10, at('2027-01-05')), '2026-12-26')
    assert.equal(relativeDateKey(12, at('2026-12-25')), '2027-01-06')
  })

  test('leap years', () => {
    assert.equal(relativeDateKey(1, at('2028-02-28')), '2028-02-29')
    assert.equal(relativeDateKey(1, at('2028-02-29')), '2028-03-01')
    assert.equal(relativeDateKey(1, at('2027-02-28')), '2027-03-01') // not a leap year
    assert.equal(relativeDateKey(-1, at('2024-03-01')), '2024-02-29')
    assert.equal(relativeDateKey(12, at('2028-02-20')), '2028-03-03')
    assert.equal(relativeDateKey(365, at('2027-03-01')), '2028-02-29')
  })

  test('the time of day does not change the date', () => {
    for (const time of ['00:00', '00:30', '12:00', '23:59']) {
      assert.equal(relativeDateKey(0, at('2026-03-27', time)), '2026-03-27', time)
      assert.equal(relativeDateKey(1, at('2026-03-27', time)), '2026-03-28', time)
    }
  })

  test('generated dates are always valid calendar dates', () => {
    for (let offset = -400; offset <= 400; offset += 7) {
      assert.notEqual(parseEventDate(relativeDateKey(offset, at('2027-02-27'))), null, String(offset))
    }
  })
})

describe('sorting by date', () => {
  test('earliest first, missing/invalid dates last (in their original order)', () => {
    const items = [
      { id: 'a', date: '2027-01-10' },
      { id: 'b' },
      { id: 'c', date: '2026-12-01' },
      { id: 'd', date: '2026-02-30' },
      { id: 'e', date: '2026-12-01' },
      { id: 'f', date: 'soon' },
    ]
    const sorted = [...items].sort((x, y) => compareEventDates(x.date, y.date)).map((item) => item.id)
    assert.deepEqual(sorted, ['c', 'e', 'a', 'b', 'd', 'f'])
  })
})

describe('cancel confirmation message', () => {
  test('never promises a re-join that would be refused', () => {
    assert.equal(cancelConfirmKey('ended'), 'join.confirmTextEnded')
    assert.equal(cancelConfirmKey('unscheduled'), 'join.confirmTextUnscheduled')
    assert.equal(cancelConfirmKey('open'), 'join.confirmText')
    assert.equal(cancelConfirmKey('full'), 'join.confirmText')
  })
})

describe('Ramadan date (nextRamadanDateKey, Umm al-Qura calendar)', () => {
  const ramadanDay = (key) => {
    const parts = new Intl.DateTimeFormat('en', { calendar: 'islamic-umalqura', day: 'numeric', month: 'numeric' }).formatToParts(new Date(`${key}T12:00:00`))
    return Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]))
  }

  test('on 2026-11-30 it keeps the original sample date (6 Ramadan 1448)', () => {
    assert.equal(nextRamadanDateKey(6, at('2026-11-30')), '2027-02-13')
  })

  test('always strictly upcoming: on 6 Ramadan itself it moves to the next year', () => {
    assert.equal(nextRamadanDateKey(6, at('2027-02-12')), '2027-02-13')
    assert.equal(nextRamadanDateKey(6, at('2027-02-13')), '2028-02-02')
    assert.equal(nextRamadanDateKey(6, at('2027-02-13', '23:59')), '2028-02-02')
  })

  test('across year ends and leap years', () => {
    assert.equal(nextRamadanDateKey(6, at('2027-11-30')), '2028-02-02')
    assert.equal(nextRamadanDateKey(6, at('2028-01-01')), '2028-02-02')
    assert.equal(nextRamadanDateKey(6, at('2028-02-29')), '2029-01-21')
    assert.equal(nextRamadanDateKey(6, at('2029-12-31')), '2030-01-10')
  })

  test('on any day the result is a valid, upcoming date on 6 Ramadan', () => {
    for (let offset = 0; offset < 3 * 365; offset += 11) {
      const now = new Date(2026, 0, 1 + offset, 9)
      const key = nextRamadanDateKey(6, now)
      assert.notEqual(parseEventDate(key), null, String(now))
      assert.ok(key > localDateKey(now), `${key} should be after ${localDateKey(now)}`)
      assert.deepEqual([ramadanDay(key).month, ramadanDay(key).day], [9, 6], key)
    }
  })

  /** Run `fn` with Intl.DateTimeFormat replaced (simulating another browser). */
  const withDateTimeFormat = (Replacement, fn) => {
    const Real = Intl.DateTimeFormat
    Intl.DateTimeFormat = Replacement
    try {
      return fn()
    } finally {
      Intl.DateTimeFormat = Real
    }
  }

  test('fallback: a browser without the Islamic calendar gives null (never a Gregorian "month 9")', () => {
    class GregorianOnly extends Intl.DateTimeFormat {
      constructor(locale, { calendar, ...options } = {}) { // eslint-disable-line no-unused-vars
        super(locale, options)
      }
    }
    assert.equal(withDateTimeFormat(GregorianOnly, () => nextRamadanDateKey(6, at('2026-11-30'))), null)
  })

  test('fallback: a failing Intl.DateTimeFormat gives null instead of throwing', () => {
    const Broken = function () {
      throw new RangeError('calendar not supported')
    }
    assert.equal(withDateTimeFormat(Broken, () => nextRamadanDateKey(6, at('2026-11-30'))), null)
  })

  test('fallback: a day that never exists gives null', () => {
    assert.equal(nextRamadanDateKey(31, at('2026-11-30')), null)
  })
})
