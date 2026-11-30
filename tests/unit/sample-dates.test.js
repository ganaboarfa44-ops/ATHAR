/**
 * The sample initiatives' rolling dates (src/data/initiatives.js), checked
 * against several fixed "today" values so the result never depends on the
 * date the tests run on.
 *
 * The data module computes its dates when it is loaded, so each scenario
 * fixes the clock and loads a fresh copy of the module.
 */
import assert from 'node:assert/strict'
import { after, describe, test } from 'node:test'
import { parseEventDate } from '../../src/utils/availability.js'

const RealDate = globalThis.Date
const RealDateTimeFormat = Intl.DateTimeFormat

/** A browser without the Islamic calendar: any requested calendar is ignored (Gregorian). */
class GregorianOnlyDateTimeFormat extends RealDateTimeFormat {
  constructor(locale, options = {}) {
    const { calendar, ...rest } = options // eslint-disable-line no-unused-vars
    super(locale, rest)
  }
}

/**
 * Load data/initiatives.js as if today were `day` (local time, mid-morning).
 * `islamicCalendar: false` simulates a browser without the Umm al-Qura calendar.
 */
async function loadDataOn(day, time = '09:30', { islamicCalendar = true } = {}) {
  const fixed = new RealDate(`${day}T${time}:00`).getTime()
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(fixed)
      else super(...args)
    }
    static now() {
      return fixed
    }
  }
  if (!islamicCalendar) Intl.DateTimeFormat = GregorianOnlyDateTimeFormat
  try {
    const url = new URL('../../src/data/initiatives.js', import.meta.url)
    url.search = `?today=${day}T${time}&islamic=${islamicCalendar}`
    const data = await import(url.href)
    return Object.fromEntries(data.initiatives.map((item) => [item.id, item]))
  } finally {
    globalThis.Date = RealDate
    Intl.DateTimeFormat = RealDateTimeFormat
  }
}

after(() => {
  globalThis.Date = RealDate
  Intl.DateTimeFormat = RealDateTimeFormat
})

/** Islamic (Umm al-Qura) month and day of a "YYYY-MM-DD" date. */
function islamicMonthDay(key) {
  const parts = new RealDateTimeFormat('en', { calendar: 'islamic-umalqura', day: 'numeric', month: 'numeric' }).formatToParts(new RealDate(`${key}T12:00:00`))
  const { month, day } = Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]))
  return [month, day]
}

const ORIGINAL_DATES = {
  'nile-cleanup': '2026-12-12',
  'winter-blankets': '2026-12-19',
  'math-tutoring': '2026-12-26',
  'reading-corners': '2027-01-09',
  'blood-drive': '2027-01-16',
  'health-awareness': '2027-01-23',
  'tree-planting': '2027-02-06',
  'ramadan-boxes': '2027-02-13',
  'digital-skills': '2027-02-20',
  'beach-cleanup': '2027-03-06',
}

describe('rolling sample dates', () => {
  test('on 2026-11-30 (the browser tests\' date) upcoming initiatives keep their original dates', async () => {
    const byId = await loadDataOn('2026-11-30')
    for (const [id, date] of Object.entries(ORIGINAL_DATES)) assert.equal(byId[id].date, date, id)
    assert.equal(byId['vision-screening'].date, '2026-11-30') // today
    assert.equal(byId['home-repairs'].date, '2026-11-20') // 10 days ago
  })

  test('distribution on any day: one past, one today, the rest upcoming; featured ones upcoming', async () => {
    for (const day of ['2026-11-30', '2027-02-13', '2027-06-15', '2028-02-29', '2030-01-01']) {
      const byId = await loadDataOn(day)
      const all = Object.values(byId)
      assert.equal(all.length, 12, day)
      assert.deepEqual(all.filter((item) => item.date < day).map((item) => item.id), ['home-repairs'], day)
      assert.deepEqual(all.filter((item) => item.date === day).map((item) => item.id), ['vision-screening'], day)
      assert.equal(all.filter((item) => item.date > day).length, 10, day)
      assert.ok(all.filter((item) => item.featured).every((item) => item.date > day), day)
      for (const item of all) assert.equal(parseEventDate(item.date), item.date, `${day}: ${item.id} has a valid date`)
    }
  })

  test('Ramadan Food Boxes is always on an upcoming 6 Ramadan', async () => {
    for (const [day, expected] of [
      ['2026-11-30', '2027-02-13'], // the original sample date
      ['2027-02-13', '2028-02-02'], // on 6 Ramadan itself: next year's
      ['2027-06-15', '2028-02-02'],
      ['2028-02-29', '2029-01-21'],
    ]) {
      const date = (await loadDataOn(day))['ramadan-boxes'].date
      assert.equal(date, expected, day)
      assert.deepEqual(islamicMonthDay(date), [9, 6], date)
    }
  })

  test('without the Islamic calendar Ramadan Food Boxes falls back to 75 days ahead', async () => {
    const byId = await loadDataOn('2026-11-30', '09:30', { islamicCalendar: false })
    assert.equal(byId['ramadan-boxes'].date, '2027-02-13') // 30 Nov 2026 + 75 days
    const later = await loadDataOn('2027-06-15', '09:30', { islamicCalendar: false })
    assert.equal(later['ramadan-boxes'].date, '2027-08-29')
    for (const [id, date] of Object.entries(ORIGINAL_DATES)) {
      if (id !== 'ramadan-boxes') assert.equal(byId[id].date, date, id) // nothing else changes
    }
  })

  test('never goes stale: a year later everything has moved with "today"', async () => {
    const byId = await loadDataOn('2027-11-30')
    assert.equal(byId['nile-cleanup'].date, '2027-12-12')
    assert.equal(byId['beach-cleanup'].date, '2028-03-05') // 96 days later (2028 is a leap year)
    assert.equal(byId['home-repairs'].date, '2027-11-20')
  })

  test('year boundary', async () => {
    const byId = await loadDataOn('2026-12-25')
    assert.equal(byId['nile-cleanup'].date, '2027-01-06')
    assert.equal(byId['home-repairs'].date, '2026-12-15')
    const newYear = await loadDataOn('2027-01-03')
    assert.equal(newYear['home-repairs'].date, '2026-12-24')
  })

  test('leap years', async () => {
    const leap = await loadDataOn('2028-02-20')
    assert.equal(leap['nile-cleanup'].date, '2028-03-03') // via 29 February
    assert.equal(leap['vision-screening'].date, '2028-02-20')
    const leapDay = await loadDataOn('2028-02-29')
    assert.equal(leapDay['vision-screening'].date, '2028-02-29')
    assert.equal(leapDay['home-repairs'].date, '2028-02-19')
    const common = await loadDataOn('2027-02-20')
    assert.equal(common['nile-cleanup'].date, '2027-03-04') // no 29 February in 2027
  })

  test('late evening still counts as the same day', async () => {
    const byId = await loadDataOn('2026-12-31', '23:59')
    assert.equal(byId['vision-screening'].date, '2026-12-31')
    assert.equal(byId['nile-cleanup'].date, '2027-01-12')
  })

  test('only the dates are generated: ids, capacities and content are unchanged', async () => {
    const byId = await loadDataOn('2026-11-30')
    assert.deepEqual(Object.keys(byId), [
      'nile-cleanup', 'winter-blankets', 'reading-corners', 'health-awareness', 'math-tutoring', 'blood-drive',
      'tree-planting', 'ramadan-boxes', 'digital-skills', 'beach-cleanup', 'vision-screening', 'home-repairs',
    ])
    assert.deepEqual(
      Object.values(byId).map((item) => item.volunteersNeeded),
      [40, 25, 15, 20, 12, 18, 35, 30, 10, 30, 14, 20],
    )
  })
})
