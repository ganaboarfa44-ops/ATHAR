/**
 * Navigation targets shared by the header, footer and pages.
 * Home sections are addressed as "/#section" so they work from any page.
 */
export const EXPLORE_PATH = '/initiatives'
export const LOGIN_PATH = '/login'
export const REGISTER_PATH = '/register'
export const MY_INITIATIVES_PATH = '/my-initiatives'
export const ACCOUNT_PATH = '/account'
export const DONATE_PATH = '/donate'
export const ABOUT_PATH = '/about'

export const NAV_LINKS = [
  { key: 'home', to: '/', match: (pathname) => pathname === '/' },
  { key: 'explore', to: EXPLORE_PATH, match: (pathname) => pathname.startsWith(EXPLORE_PATH) },
  { key: 'donate', to: DONATE_PATH, match: (pathname) => pathname === DONATE_PATH },
  { key: 'about', to: ABOUT_PATH, match: (pathname) => pathname === ABOUT_PATH },
]

/** Extra link shown only to logged-in volunteers. */
export const MEMBER_LINK = {
  key: 'myInitiatives',
  to: MY_INITIATIVES_PATH,
  match: (pathname) => pathname === MY_INITIATIVES_PATH,
}

export const ACCOUNT_LINK = {
  key: 'account',
  to: ACCOUNT_PATH,
  match: (pathname) => pathname === ACCOUNT_PATH,
}

/** Pages that need an active session (visitors are sent to Login first). */
export const PROTECTED_PATHS = [MY_INITIATIVES_PATH, ACCOUNT_PATH]

export const initiativePath = (id) => `/initiatives/${encodeURIComponent(id)}`

/** Anchor of the Join panel on a details page (used to return after login). */
export const JOIN_ANCHOR = 'join-initiative'

/** "/login?redirect=…" — remembers where the visitor wanted to go. */
export const withRedirect = (path, redirect) =>
  redirect ? `${path}?redirect=${encodeURIComponent(redirect)}` : path
