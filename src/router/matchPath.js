/**
 * Match a pathname against a pattern like "/initiatives/:id".
 * Returns an object of decoded params on success, or null.
 */
export function matchPath(pattern, pathname) {
  const clean = (path) => path.replace(/\/+$/, '') || '/'
  const patternParts = clean(pattern).split('/')
  const pathParts = clean(pathname).split('/')
  if (patternParts.length !== pathParts.length) return null

  const params = {}
  for (let i = 0; i < patternParts.length; i++) {
    const part = patternParts[i]
    if (part.startsWith(':')) {
      try {
        params[part.slice(1)] = decodeURIComponent(pathParts[i])
      } catch {
        return null
      }
    } else if (part !== pathParts[i]) {
      return null
    }
  }
  return params
}
