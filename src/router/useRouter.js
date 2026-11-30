import { useContext } from 'react'
import { RouterContext } from './RouterContext.js'

/** Access the current location ({ pathname, search, hash }) and navigate(). */
export function useRouter() {
  const context = useContext(RouterContext)
  if (!context) {
    throw new Error('useRouter must be used inside <RouterProvider>')
  }
  return context
}
