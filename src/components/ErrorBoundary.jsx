import { Component } from 'react'

const keysChanged = (previous = [], next = []) =>
  previous.length !== next.length || previous.some((key, index) => !Object.is(key, next[index]))

/**
 * Catches errors thrown while rendering its children and shows `fallback`
 * instead of a blank screen. Reusable around any part of the tree.
 *
 *   <ErrorBoundary
 *     fallback={({ error, reset }) => <ErrorFallback onRetry={reset} />}
 *     resetKeys={[location.pathname]}   // clear the error when these change
 *     onError={(error, info) => …}      // e.g. report to a logging service
 *   >
 *     <Page />
 *   </ErrorBoundary>
 *
 * `fallback` may be a render function ({ error, reset }) or a plain element.
 * `reset()` clears the error and renders the children again (the retry).
 *
 * Only render/lifecycle errors are caught (React's rule): errors in event
 * handlers, timers and promises still need their own try/catch.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      // Developer-only details; users only ever see the friendly fallback.
      console.error(
        `[ErrorBoundary] ${this.props.name ?? 'Unnamed boundary'} caught an error:`,
        error,
        info?.componentStack ?? '',
      )
    }
    this.props.onError?.(error, info)
  }

  componentDidUpdate(previousProps, previousState) {
    // Only reset for an error that was already showing before this update,
    // so the update that *caused* the error does not immediately clear it.
    if (previousState.error && this.state.error && keysChanged(previousProps.resetKeys, this.props.resetKeys)) {
      this.reset()
    }
  }

  reset = () => {
    this.props.onReset?.()
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (error) {
      const { fallback = null } = this.props
      return typeof fallback === 'function' ? fallback({ error, reset: this.reset }) : fallback
    }
    return this.props.children
  }
}
