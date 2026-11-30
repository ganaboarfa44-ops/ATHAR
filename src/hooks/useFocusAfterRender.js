import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Move keyboard/screen-reader focus to an element after the next render
 * (e.g. when the button that had focus is replaced by a status message).
 *
 *   const [ref, requestFocus] = useFocusAfterRender()
 *   <h2 ref={ref} tabIndex={-1}>…</h2>
 *   requestFocus()   // call from an event handler
 */
export function useFocusAfterRender() {
  const ref = useRef(null)
  const [request, setRequest] = useState(0)

  useEffect(() => {
    if (request) ref.current?.focus()
  }, [request])

  const requestFocus = useCallback(() => setRequest((count) => count + 1), [])
  return [ref, requestFocus]
}
