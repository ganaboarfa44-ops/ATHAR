import { useRouter } from './useRouter.js'

/**
 * Internal link that navigates without a page reload.
 * Modifier clicks (Ctrl/Cmd/Shift/middle-click) keep normal browser behaviour,
 * so "open in new tab" still works because `href` is a real URL.
 */
export default function Link({ to, replace = false, onClick, children, ...rest }) {
  const { navigate } = useRouter()

  const handleClick = (event) => {
    onClick?.(event)
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      rest.target === '_blank'
    ) {
      return
    }
    event.preventDefault()
    navigate(to, { replace })
  }

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  )
}
