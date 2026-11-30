/**
 * Safe JSON wrapper around window.localStorage.
 *
 * - Never throws: missing, unparsable or invalid values fall back to a default.
 * - If localStorage is unavailable (privacy mode, disabled storage, quota
 *   exceeded) values are kept in memory instead, so the app keeps working
 *   for the current page session.
 */

export const STORAGE_KEYS = {
  users: 'athar_users',
  session: 'athar_current_user',
  registrations: 'athar_initiative_registrations',
}

const memory = new Map()
let cachedStore

function getStore() {
  if (cachedStore !== undefined) return cachedStore
  try {
    const store = window.localStorage
    const probe = '__athar_probe__'
    store.setItem(probe, probe)
    store.removeItem(probe)
    cachedStore = store
  } catch {
    cachedStore = null
  }
  return cachedStore
}

/** True when data survives a page refresh (real localStorage is usable). */
export function isPersistentStorage() {
  return getStore() !== null
}

function readRaw(key) {
  if (memory.has(key)) return memory.get(key)
  try {
    return getStore()?.getItem(key) ?? null
  } catch {
    return null
  }
}

/**
 * Read and parse a JSON value.
 * `sanitize(parsed)` may return a cleaned value, or undefined to reject it.
 */
export function readJSON(key, fallback, sanitize) {
  const raw = readRaw(key)
  if (raw == null) return fallback
  try {
    const parsed = JSON.parse(raw)
    if (!sanitize) return parsed
    const clean = sanitize(parsed)
    return clean === undefined ? fallback : clean
  } catch {
    // Corrupted JSON: ignore it; it will be replaced on the next write.
    return fallback
  }
}

/** Serialize and store a value. Returns true if it was persisted to localStorage. */
export function writeJSON(key, value) {
  const raw = JSON.stringify(value)
  const store = getStore()
  if (store) {
    try {
      store.setItem(key, raw)
      memory.delete(key)
      return true
    } catch {
      // Quota exceeded or storage revoked: fall through to memory.
    }
  }
  memory.set(key, raw)
  return false
}

export function removeKey(key) {
  memory.delete(key)
  try {
    getStore()?.removeItem(key)
  } catch {
    // Nothing to do.
  }
}
