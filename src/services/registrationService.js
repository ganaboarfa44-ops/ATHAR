/**
 * Initiative registrations (who joined what), stored separately from accounts.
 *
 *   athar_initiative_registrations [{ userId, initiativeId, joinedAt }]
 *
 * One entry per (user, initiative) pair — duplicates are never written.
 */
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

/** Resolves { ok: true } or { ok: false, error: 'alreadyJoined' }. */
export function addRegistration(userId, initiativeId) {
  const all = getAll()
  if (all.some((entry) => entry.userId === userId && entry.initiativeId === initiativeId)) {
    return { ok: false, error: 'alreadyJoined' }
  }
  writeJSON(STORAGE_KEYS.registrations, [...all, { userId, initiativeId, joinedAt: new Date().toISOString() }])
  return { ok: true }
}

export function removeRegistration(userId, initiativeId) {
  const all = getAll()
  const remaining = all.filter((entry) => !(entry.userId === userId && entry.initiativeId === initiativeId))
  if (remaining.length !== all.length) writeJSON(STORAGE_KEYS.registrations, remaining)
  return { ok: remaining.length !== all.length }
}
