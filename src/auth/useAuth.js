import { useContext } from 'react'
import { AuthContext } from './AuthContext.js'

/**
 * Current server account session and browser-local initiative registrations.
 *
 *   const { user, login, register, logout, isJoined, joinInitiative, cancelRegistration } = useAuth()
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
