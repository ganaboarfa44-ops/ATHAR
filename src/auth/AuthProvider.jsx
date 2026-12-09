import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  authenticate,
  endSession,
  getCurrentUser,
  registerUser,
  updateUserProfile,
} from '../services/authService.js'
import {
  addRegistration,
  getRegistrationState,
  removeRegistration,
} from '../services/registrationService.js'
import { STORAGE_KEYS, writeJSON } from '../services/storage.js'
import { getAvailability as computeAvailability } from '../utils/availability.js'
import { AuthContext } from './AuthContext.js'

const WATCHED_KEYS = new Set(Object.values(STORAGE_KEYS))

/**
 * Combine the server-authenticated user with database-backed registrations.
 */
async function readSnapshot(user, authStatus = 'ready', authError = null) {
  let registrationState = { registrations: [], counts: {} }
  let registrationError = null
  try {
    registrationState = await getRegistrationState()
  } catch (error) {
    console.error('Could not load initiative registrations', error.code ?? error.message)
    registrationError = error
  }
  return {
    user,
    registrations: user
      ? registrationState.registrations.filter((entry) => entry.userId === user.id)
      : [],
    registrationCounts: registrationState.counts,
    registrationError,
    authStatus,
    authError,
  }
}

/**
 * User accounts, sessions, and initiative joins are managed by the server.
 */
export function AuthProvider({ children }) {
  const [snapshot, setSnapshot] = useState(() => ({
    user: null,
    registrations: [],
    registrationCounts: {},
    registrationError: null,
    authStatus: 'loading',
    authError: null,
  }))
  const { user, registrations, registrationCounts, registrationError, authStatus, authError } = snapshot

  const refresh = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser()
      setSnapshot(await readSnapshot(currentUser))
    } catch (error) {
      console.error('Could not restore the account session', error.code ?? error.message)
      setSnapshot(await readSnapshot(null, 'error', error))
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
      .then(async (currentUser) => {
        const nextSnapshot = await readSnapshot(currentUser)
        if (active) setSnapshot(nextSnapshot)
      })
      .catch((error) => {
        if (!active) return
        console.error('Could not restore the account session', error.code ?? error.message)
        void readSnapshot(null, 'error', error).then((nextSnapshot) => {
          if (active) setSnapshot(nextSnapshot)
        })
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
        setSnapshot(await readSnapshot(result.user))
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
        setSnapshot(await readSnapshot(result.user))
        writeJSON(STORAGE_KEYS.authVersion, Date.now())
      }
      return result
    },
    [],
  )

  const updateProfile = useCallback(async (values) => {
    const result = await updateUserProfile(values)
    if (result.ok) {
      setSnapshot((current) => ({ ...current, user: result.user }))
      writeJSON(STORAGE_KEYS.authVersion, Date.now())
    }
    return result
  }, [])

  /** Ends the server session only; accounts and initiative registrations stay saved. */
  const logout = useCallback(async () => {
    await endSession()
    setSnapshot((current) => ({
      ...current,
      user: null,
      registrations: [],
      authStatus: 'ready',
      authError: null,
    }))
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
    async (initiativeId) => {
      if (!user) {
        void refresh()
        return { ok: false, error: 'notLoggedIn' }
      }
      const result = await addRegistration(initiativeId)
      if (result.ok) {
        setSnapshot((current) => ({
          ...current,
          registrations: [...current.registrations, result.registration],
          registrationCounts: { ...current.registrationCounts, ...result.counts },
        }))
        writeJSON(STORAGE_KEYS.authVersion, Date.now())
      } else {
        // The server refused (e.g. the initiative became full or ended while this
        // page was open): reload the latest state so the page stops offering Join.
        void refresh()
      }
      return result
    },
    [user, refresh],
  )

  const cancelRegistration = useCallback(
    async (initiativeId) => {
      if (!user) {
        void refresh()
        return { ok: false, error: 'notLoggedIn' }
      }
      const result = await removeRegistration(initiativeId)
      if (result.ok) {
        setSnapshot((current) => ({
          ...current,
          registrations: current.registrations.filter((entry) => entry.initiativeId !== initiativeId),
          registrationCounts: result.counts,
          registrationError: null,
        }))
        writeJSON(STORAGE_KEYS.authVersion, Date.now())
      }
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
      registrationError,
      register,
      login,
      updateProfile,
      logout,
      getRegistration,
      getAvailability,
      joinInitiative,
      cancelRegistration,
    }),
    [user, authStatus, authError, refresh, registrations, registrationError, register, login, updateProfile, logout, getRegistration, getAvailability, joinInitiative, cancelRegistration],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
