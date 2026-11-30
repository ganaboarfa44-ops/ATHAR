/**
 * Initiative registrations (who joined what), stored separately from accounts.
 *
 *   athar_initiative_registrations [{ userId, initiativeId, joinedAt }]
 *
 * One entry per (user, initiative) pair — duplicates are never written.
 *
 * The number of volunteers who joined an initiative is the number of entries
 * for it (from every account in this browser). Joining is refused when the
 * initiative is full (entries >= volunteersNeeded), its date has passed, or it
 * has no valid date yet.
 */
import { getInitiativeById } from '../data/initiatives.js'
import { getAvailability } from '../utils/availability.js'
import { STORAGE_KEYS, readJSON, writeJSON } from './storage.js'

function sanitizeRegistrations(value) {
  if (!Array.isArray(value)) return undefined
  const seen = new Set()
  return value.filter((entry) => {
    if (!entry || typeof entry.userId !== 'string' || typeof entry.initiativeId !== 'string') return false
    const key = `${entry.userId}::${entry.initiativeId}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const getAll = () => readJSON(STORAGE_KEYS.registrations, [], sanitizeRegistrations)

export function getUserRegistrations(userId) {
  if (!userId) return []
  return getAll().filter((entry) => entry.userId === userId)
}

/** Number of volunteers registered for each initiative: { [initiativeId]: count }. */
export function getRegistrationCounts() {
  const counts = {}
  for (const entry of getAll()) counts[entry.initiativeId] = (counts[entry.initiativeId] ?? 0) + 1
  return counts
}

/**
 * Join an initiative. Resolves { ok: true } or { ok: false, error } where error is
 * 'alreadyJoined' | 'notFound' | 'ended' | 'unscheduled' | 'full'.
 *
 * The rules are checked here, against freshly read storage, so they hold even
 * if the page showing the Join button is out of date. Read-check-write runs
 * synchronously, so repeated clicks cannot overbook. Each write stores the list
 * it just checked plus one entry, so a write can never take an initiative past
 * its capacity.
 *
 * `now` and `findInitiative` can be overridden (used by tests).
 */
export function addRegistration(userId, initiativeId, { now = new Date(), findInitiative = getInitiativeById } = {}) {
  const all = getAll()
  if (all.some((entry) => entry.userId === userId && entry.initiativeId === initiativeId)) {
    return { ok: false, error: 'alreadyJoined' }
  }
  const initiative = findInitiative(initiativeId)
  if (!initiative) return { ok: false, error: 'notFound' }

  const joined = all.filter((entry) => entry.initiativeId === initiativeId).length
  const availability = getAvailability(initiative, joined, now)
  if (!availability.canJoin) return { ok: false, error: availability.status }

  writeJSON(STORAGE_KEYS.registrations, [...all, { userId, initiativeId, joinedAt: now.toISOString() }])
  return { ok: true }
}

export function removeRegistration(userId, initiativeId) {
  const all = getAll()
  const remaining = all.filter((entry) => !(entry.userId === userId && entry.initiativeId === initiativeId))
  if (remaining.length !== all.length) writeJSON(STORAGE_KEYS.registrations, remaining)
  return { ok: remaining.length !== all.length }
}
