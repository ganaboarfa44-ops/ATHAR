import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  authenticate,
  endSession,
  getCurrentUser,
  registerUser,
  startSession,
} from '../services/authService.js'
import { addRegistration, getUserRegistrations, removeRegistration } from '../services/registrationService.js'
import { STORAGE_KEYS, isPersistentStorage } from '../services/storage.js'
import { AuthContext } from './AuthContext.js'

const WATCHED_KEYS = new Set(Object.values(STORAGE_KEYS))

/** Read the session and its registrations from storage in one go. */
function readSnapshot() {
  const user = getCurrentUser()
  return { user, registrations: user ? getUserRegistrations(user.id) : [] }
}

/**
 * Demo authentication state (Local Storage only — not secure, see services/password.js).
 * The session is read synchronously on first render, so a refresh keeps the user logged in.
 */
export function AuthProvider({ children }) {
  const [snapshot, setSnapshot] = useState(readSnapshot)
  const refresh = useCallback(() => setSnapshot(readSnapshot()), [])
  const { user, registrations } = snapshot

  // Keep several open tabs in sync (login/logout/join in another tab).
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === null || WATCHED_KEYS.has(event.key)) refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [refresh])

  const register = useCallback(
    async (values) => {
      const result = await registerUser(values)
      if (result.ok) {
        startSession(result.user.id)
        refresh()
      }
      return result
    },
    [refresh],
  )

  const login = useCallback(
    async (email, password) => {
      const result = await authenticate(email, password)
      if (result.ok) {
        startSession(result.user.id)
        refresh()
      }
      return result
    },
    [refresh],
  )

  /** Ends the session only; accounts and registrations stay saved. */
  const logout = useCallback(() => {
    endSession()
    refresh()
  }, [refresh])

  const getRegistration = useCallback(
    (initiativeId) => registrations.find((entry) => entry.initiativeId === initiativeId) ?? null,
    [registrations],
  )

  const joinInitiative = useCallback(
    (initiativeId) => {
      // Always re-read the session: it may have ended in another tab.
      const current = getCurrentUser()
      if (!current) {
        refresh()
        return { ok: false, error: 'notLoggedIn' }
      }
      const result = addRegistration(current.id, initiativeId)
      refresh()
      return result
    },
    [refresh],
  )

  const cancelRegistration = useCallback(
    (initiativeId) => {
      const current = getCurrentUser()
      if (!current) {
        refresh()
        return { ok: false, error: 'notLoggedIn' }
      }
      const result = removeRegistration(current.id, initiativeId)
      refresh()
      return result
    },
    [refresh],
  )

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      registrations,
      persistent: isPersistentStorage(),
      register,
      login,
      logout,
      getRegistration,
      joinInitiative,
      cancelRegistration,
    }),
    [user, registrations, register, login, logout, getRegistration, joinInitiative, cancelRegistration],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
