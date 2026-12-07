import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RouterContext } from './RouterContext.js'

/**
 * Minimal client-side router built on the History API (no dependency).
 *
 * - navigate('/initiatives')            push a new entry and scroll to top
 * - navigate('/#section')               go to a page and scroll to an element id
 * - navigate(url, { replace: true, scroll: false })  update the URL in place
 *
 * Production hosting must serve index.html for unknown paths (SPA fallback).
 * `vite` and `vite preview` already do this.
 */

let navigationKey = 0

function readLocation(scroll) {
  const { pathname, search, hash } = window.location
  return { pathname, search, hash, scroll, key: ++navigationKey }
}

export function RouterProvider({ children }) {
  const [location, setLocation] = useState(() => readLocation(false))
  const previousPath = useRef(location.pathname)

  // Back/forward buttons (and plain #hash links) fire popstate.
  useEffect(() => {
    const onPopState = () => setLocation(readLocation(false))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((to, { replace = false, scroll = true } = {}) => {
    const url = new URL(to, window.location.href)
    if (url.origin !== window.location.origin) {
      window.location.assign(url.href)
      return
    }
    const method = replace ? 'replaceState' : 'pushState'
    window.history[method](null, '', `${url.pathname}${url.search}${url.hash}`)
    setLocation({
      pathname: url.pathname,
      search: url.search,
      hash: url.hash,
      scroll,
      key: ++navigationKey,
    })
  }, [])

  // After rendering a new location: scroll to the #hash target or the top,
  // and move focus to <main> when the page changed (screen-reader friendly).
  useEffect(() => {
    const pageChanged = previousPath.current !== location.pathname
    previousPath.current = location.pathname

    if (pageChanged) {
      document.getElementById('main-content')?.focus({ preventScroll: true })
    }
    if (!location.scroll) return

    const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null
    if (target) {
      target.scrollIntoView({ behavior: pageChanged ? 'instant' : 'smooth', block: 'start' })
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [location])

  const value = useMemo(() => ({ location, navigate }), [location, navigate])

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}
