import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  authenticate,
  endSession,
  getCurrentUser,
  registerUser,
} from '../services/authService.js'
import {
  addRegistration,
  getRegistrationCounts,
  getUserRegistrations,
  removeRegistration,
} from '../services/registrationService.js'
import { STORAGE_KEYS, writeJSON } from '../services/storage.js'
import { getAvailability as computeAvailability } from '../utils/availability.js'
import { AuthContext } from './AuthContext.js'

const WATCHED_KEYS = new Set(Object.values(STORAGE_KEYS))

/**
 * Combine the server-authenticated user with this browser's initiative registrations.
 */
function readSnapshot(user, authStatus = 'ready', authError = null) {
  return {
    user,
    registrations: user ? getUserRegistrations(user.id) : [],
    registrationCounts: getRegistrationCounts(),
    authStatus,
    authError,
  }
}

/**
 * User accounts and sessions are managed by the server; initiative joins remain browser-local.
 */
export function AuthProvider({ children }) {
  const [snapshot, setSnapshot] = useState(() => readSnapshot(null, 'loading'))
  const { user, registrations, registrationCounts, authStatus, authError } = snapshot

  const refresh = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser()
      setSnapshot(readSnapshot(currentUser))
    } catch (error) {
      console.error('Could not restore the account session', error.code ?? error.message)
      setSnapshot(readSnapshot(null, 'error', error))
    }
  }, [])

  // Keep several open tabs in sync without storing account or session data locally.
  useEffect(() => {
    let active = true
    const onStorage = (event) => {
      if (event.key === null || WATCHED_KEYS.has(event.key)) void refresh()
    }
    window.addEventListener('storage', onStorage)

    getCurrentUser()
      .then((currentUser) => {
        if (active) setSnapshot(readSnapshot(currentUser))
      })
      .catch((error) => {
        if (!active) return
        console.error('Could not restore the account session', error.code ?? error.message)
        setSnapshot(readSnapshot(null, 'error', error))
      })

    return () => {
      active = false
      window.removeEventListener('storage', onStorage)
    }
  }, [refresh])

  const register = useCallback(
    async (values) => {
      const result = await registerUser(values)
      if (result.ok) {
        setSnapshot(readSnapshot(result.user))
        writeJSON(STORAGE_KEYS.authVersion, Date.now())
      }
      return result
    },
    [],
  )

  const login = useCallback(
    async (email, password) => {
      const result = await authenticate(email, password)
      if (result.ok) {
        setSnapshot(readSnapshot(result.user))
        writeJSON(STORAGE_KEYS.authVersion, Date.now())
      }
      return result
    },
    [],
  )

  /** Ends the server session only; accounts and initiative registrations stay saved. */
  const logout = useCallback(async () => {
    await endSession()
    setSnapshot(readSnapshot(null))
    writeJSON(STORAGE_KEYS.authVersion, Date.now())
  }, [])

  const getRegistration = useCallback(
    (initiativeId) => registrations.find((entry) => entry.initiativeId === initiativeId) ?? null,
    [registrations],
  )

  /** Spots left / full / ended for an initiative, using today's date (see utils/availability.js). */
  const getAvailability = useCallback(
    (initiative) => computeAvailability(initiative, registrationCounts[initiative?.id] ?? 0),
    [registrationCounts],
  )

  const joinInitiative = useCallback(
    (initiativeId) => {
      if (!user) {
        void refresh()
        return { ok: false, error: 'notLoggedIn' }
      }
      const result = addRegistration(user.id, initiativeId)
      setSnapshot((current) => ({
        ...current,
        registrations: getUserRegistrations(user.id),
        registrationCounts: getRegistrationCounts(),
      }))
      return result
    },
    [user, refresh],
  )

  const cancelRegistration = useCallback(
    (initiativeId) => {
      if (!user) {
        void refresh()
        return { ok: false, error: 'notLoggedIn' }
      }
      const result = removeRegistration(user.id, initiativeId)
      setSnapshot((current) => ({
        ...current,
        registrations: getUserRegistrations(user.id),
        registrationCounts: getRegistrationCounts(),
      }))
      return result
    },
    [user, refresh],
  )

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      authStatus,
      authError,
      refreshAuth: refresh,
      registrations,
      register,
      login,
      logout,
      getRegistration,
      getAvailability,
      joinInitiative,
      cancelRegistration,
    }),
    [user, authStatus, authError, refresh, registrations, register, login, logout, getRegistration, getAvailability, joinInitiative, cancelRegistration],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
