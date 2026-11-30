/**
 * Test fixture for the ErrorBoundary components (not part of the app build).
 * It renders the real ErrorBoundary, ErrorFallback and AppErrorBoundary around
 * a component that throws on demand, so the browser test can check the
 * fallback, retry and normal rendering. Controlled through window.__fixture:
 *
 *   window.__fixture.armed.page = true   // <Bomb id="page"> throws when it next renders
 *   click #rerender                      // re-render everything (boundaries keep their error)
 */
/* eslint-disable react-refresh/only-export-components -- test entry file; it is never hot-reloaded */
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../../src/index.css'
import '../../../../src/App.css'
import AppErrorBoundary from '../../../../src/components/AppErrorBoundary.jsx'
import ErrorBoundary from '../../../../src/components/ErrorBoundary.jsx'
import ErrorFallback from '../../../../src/components/ErrorFallback.jsx'
import { LanguageProvider } from '../../../../src/i18n/LanguageProvider.jsx'
import { RouterProvider } from '../../../../src/router/RouterProvider.jsx'

const fixture = (window.__fixture = { armed: {}, caught: [], resets: 0 })

/** Throws while rendering whenever `window.__fixture.armed[id]` is true. */
function Bomb({ id }) {
  if (fixture.armed[id]) throw new Error(`Test explosion in ${id}`)
  return (
    <p className="fixture-ok" data-ok={id}>
      {id} rendered normally
    </p>
  )
}

function Fixture() {
  const [tick, setTick] = useState(0)
  const [resetKey, setResetKey] = useState(0)

  return (
    <>
      <button type="button" id="rerender" onClick={() => setTick((n) => n + 1)}>
        Re-render ({tick})
      </button>
      <button type="button" id="change-reset-key" onClick={() => setResetKey((n) => n + 1)}>
        Change reset key
      </button>

      <section id="normal">
        <ErrorBoundary name="Normal" fallback={<p id="normal-fallback">should never show</p>}>
          <p id="normal-child">
            Plain child <strong>with markup</strong> ({tick})
          </p>
        </ErrorBoundary>
      </section>

      <section id="page">
        <LanguageProvider>
          <RouterProvider>
            <ErrorBoundary
              name="Fixture page"
              onError={(error, info) => fixture.caught.push({ message: error.message, hasStack: Boolean(info?.componentStack) })}
              onReset={() => fixture.resets++}
              fallback={({ error, reset }) => <ErrorFallback error={error} onRetry={reset} />}
            >
              <Bomb id="page" tick={tick} />
            </ErrorBoundary>
          </RouterProvider>
        </LanguageProvider>
      </section>

      <section id="custom">
        <ErrorBoundary name="Custom" resetKeys={[resetKey]} fallback={<p id="custom-fallback">Custom fallback</p>}>
          <Bomb id="custom" tick={tick} />
        </ErrorBoundary>
      </section>

      <section id="app">
        <AppErrorBoundary>
          <Bomb id="app" tick={tick} />
        </AppErrorBoundary>
      </section>
    </>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Fixture />
  </StrictMode>,
)
