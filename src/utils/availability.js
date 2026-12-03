/**
 * Joining rules for an initiative: how many volunteer spots are left
 * (capacity = `volunteersNeeded`) and whether its date has passed.
 *
 * Pure functions (no storage, no React) so the same rules are used by the
 * registration service (which enforces them) and the UI (which displays them).
 *
 * Initiative dates are calendar days ("YYYY-MM-DD", no time). They are compared
 * with today's date on the user's device, so an initiative stays open for the
 * whole of its own day and counts as ended from the next day. An initiative
 * without a valid date cannot be joined until its date is announced.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (value) => String(value).padStart(2, '0')

/**
 * Normalised "YYYY-MM-DD" for a real calendar date, or null when the value is
 * missing, not a string, badly formatted or impossible (e.g. "2026-02-30").
 */
export function parseEventDate(value) {
  if (typeof value !== 'string') return null
  const match = DATE_PATTERN.exec(value.trim())
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(2000, month - 1, day)
  date.setFullYear(year) // avoids the 0–99 → 1900s year mapping of the Date constructor
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return `${match[1]}-${match[2]}-${match[3]}`
}

/** Today's date on this device (local time, not UTC) as "YYYY-MM-DD". */
export function localDateKey(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * The local calendar date `offsetDays` away from `now` ("YYYY-MM-DD"):
 * 0 = today, 1 = tomorrow, -1 = yesterday. Month/year ends and leap days are
 * handled by the Date arithmetic; noon avoids daylight-saving gaps at midnight.
 */
export function relativeDateKey(offsetDays, now = new Date()) {
  return localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays, 12))
}

const RAMADAN = 9 // Ramadan is the 9th month of the Islamic calendar
const MAX_SEARCH_DAYS = 400 // an Islamic year is ~354 days, so the next date is always within this

/**
 * The next local calendar date (strictly after today, so always upcoming) that
 * falls on `day` of Ramadan in the Umm al-Qura Islamic calendar, as
 * "YYYY-MM-DD". Returns null when the browser does not support that calendar
 * (or no such date exists, e.g. day 31), so callers can use a fixed fallback.
 */
export function nextRamadanDateKey(day, now = new Date()) {
  const calendar = 'islamic-umalqura'
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en', { calendar, day: 'numeric', month: 'numeric' })
  } catch {
    return null // no usable Intl support
  }
  // A browser without this calendar silently formats Gregorian dates instead.
  if (formatter.resolvedOptions().calendar !== calendar) return null

  for (let offset = 1; offset <= MAX_SEARCH_DAYS; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12)
    const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]))
    if (Number(parts.month) === RAMADAN && Number(parts.day) === day) return localDateKey(date)
  }
  return null
}

/** Sort order for event dates: earliest first, missing/invalid dates last. */
export function compareEventDates(a, b) {
  const dayA = parseEventDate(a)
  const dayB = parseEventDate(b)
  if (dayA === dayB) return 0
  if (dayA === null) return 1
  if (dayB === null) return -1
  return dayA < dayB ? -1 : 1
}

/**
 * True only when the date is valid and strictly before today. An initiative
 * dated today is still open; a missing or invalid date is never treated as past.
 */
export function isPastEvent(date, now = new Date()) {
  const day = parseEventDate(date)
  return day !== null && day < localDateKey(now)
}

/** Capacity as a positive whole number, or null when it is not set/invalid (no limit). */
export function getCapacity(initiative) {
  const value = initiative?.volunteersNeeded
  return Number.isInteger(value) && value > 0 ? value : null
}

/**
 * Availability of one initiative given how many volunteers have joined it.
 *
 *   status: 'open' | 'full' | 'ended' | 'unscheduled'
 *     'unscheduled' = missing/invalid date (joining not open yet);
 *     it and 'ended' take priority over 'full'
 *   remaining: spots left (never negative), or null when there is no capacity limit
 */
export function getAvailability(initiative, joinedCount = 0, now = new Date()) {
  const capacity = getCapacity(initiative)
  const joined = Number.isFinite(joinedCount) && joinedCount > 0 ? Math.floor(joinedCount) : 0
  const remaining = capacity === null ? null : Math.max(0, capacity - joined)
  const isFull = remaining === 0
  const hasValidDate = parseEventDate(initiative?.date) !== null
  const hasEnded = isPastEvent(initiative?.date, now)
  let status = 'open'
  if (!hasValidDate) status = 'unscheduled'
  else if (hasEnded) status = 'ended'
  else if (isFull) status = 'full'
  return { capacity, joined, remaining, isFull, hasEnded, hasValidDate, status, canJoin: status === 'open' }
}

/**
 * Translation key for the "cancel your registration?" message. It must not
 * promise a re-join that the rules would refuse.
 */
export function cancelConfirmKey(status) {
  if (status === 'ended') return 'join.confirmTextEnded'
  if (status === 'unscheduled') return 'join.confirmTextUnscheduled'
  return 'join.confirmText'
}
