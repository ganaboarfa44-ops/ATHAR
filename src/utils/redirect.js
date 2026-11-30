import { LOGIN_PATH, REGISTER_PATH } from '../data/navigation.js'

/**
 * Validate a ?redirect= value so it can only point inside this app
 * (prevents open redirects such as "//evil.example" or "https://…").
 */
export function getSafeRedirect(value, fallback) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback
  }
  try {
    const url = new URL(value, window.location.origin)
    if (url.origin !== window.location.origin) return fallback
    // Never bounce back into the auth pages themselves.
    if (url.pathname === LOGIN_PATH || url.pathname === REGISTER_PATH) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}

/** Read the redirect target from a location.search string. */
export function readRedirect(search, fallback) {
  return getSafeRedirect(new URLSearchParams(search).get('redirect'), fallback)
}

/** Translation key (under `auth.`) explaining why Login/Register was opened. */
export function redirectReasonKey(search) {
  const target = readRedirect(search, null)
  if (!target) return null
  if (target.startsWith('/initiatives/')) return 'reasonJoin'
  if (target.startsWith('/my-initiatives')) return 'reasonMyInitiatives'
  return 'reasonGeneric'
}
