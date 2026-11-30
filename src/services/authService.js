/**
 * Demo account & session storage (frontend only — see password.js warning).
 *
 *   athar_users        [{ id, name, email, passwordHash, createdAt }]
 *   athar_current_user { userId, loggedInAt }   ← the active session only
 *
 * Accounts and the session are stored separately: logging out removes the
 * session and never touches accounts or initiative registrations.
 */
import { createId, hashPassword, verifyPassword } from './password.js'
import { STORAGE_KEYS, readJSON, removeKey, writeJSON } from './storage.js'

export const normalizeEmail = (email) => String(email ?? '').trim().toLowerCase()

const isNonEmptyString = (value) => typeof value === 'string' && value.length > 0

function sanitizeUsers(value) {
  if (!Array.isArray(value)) return undefined
  return value.filter(
    (user) =>
      user &&
      isNonEmptyString(user.id) &&
      isNonEmptyString(user.name) &&
      isNonEmptyString(user.email) &&
      isNonEmptyString(user.passwordHash),
  )
}

function sanitizeSession(value) {
  return value && isNonEmptyString(value.userId) ? value : undefined
}

const getUsers = () => readJSON(STORAGE_KEYS.users, [], sanitizeUsers)

/** Public view of an account — never expose the password hash to the UI. */
const toPublicUser = ({ id, name, email }) => ({ id, name, email })

export function findUserByEmail(email) {
  const normalized = normalizeEmail(email)
  return getUsers().find((user) => user.email === normalized) ?? null
}

/** Create an account. Resolves { ok: true, user } or { ok: false, error }. */
export async function registerUser({ name, email, password }) {
  const normalized = normalizeEmail(email)
  if (findUserByEmail(normalized)) return { ok: false, error: 'emailTaken' }

  const user = {
    id: createId(),
    name: String(name).trim().replace(/\s+/g, ' '),
    email: normalized,
    passwordHash: await hashPassword(password),
    createdAt: new Date().toISOString(),
  }
  // Re-read right before writing in case another tab changed the list.
  const users = getUsers()
  if (users.some((existing) => existing.email === normalized)) return { ok: false, error: 'emailTaken' }
  writeJSON(STORAGE_KEYS.users, [...users, user])
  return { ok: true, user: toPublicUser(user) }
}

/** Check credentials. Same generic error for unknown email and wrong password. */
export async function authenticate(email, password) {
  const user = findUserByEmail(email)
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { ok: false, error: 'invalidCredentials' }
  }
  return { ok: true, user: toPublicUser(user) }
}

export function startSession(userId) {
  writeJSON(STORAGE_KEYS.session, { userId, loggedInAt: new Date().toISOString() })
}

export function endSession() {
  removeKey(STORAGE_KEYS.session)
}

/** The logged-in account, or null (no session, or its account no longer exists). */
export function getCurrentUser() {
  const session = readJSON(STORAGE_KEYS.session, null, sanitizeSession)
  if (!session) return null
  const user = getUsers().find((item) => item.id === session.userId)
  return user ? toPublicUser(user) : null
}
