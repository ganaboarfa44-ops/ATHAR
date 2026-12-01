import { LanguageProvider } from '../i18n/LanguageProvider.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import ErrorFallback from './ErrorFallback.jsx'

/**
 * Last line of defence around the whole app (providers, navbar, footer).
 * The fallback brings its own LanguageProvider because the app's providers
 * may be the part that failed; the saved language is read again from storage.
 * Retry remounts the whole app.
 */
export default function AppErrorBoundary({ children }) {
  return (
    <ErrorBoundary
      name="App"
      fallback={({ error, reset }) => (
        <LanguageProvider>
          <ErrorFallback variant="app" error={error} onRetry={reset} />
        </LanguageProvider>
      )}
    >
      {children}
    </ErrorBoundary>
  )
}
