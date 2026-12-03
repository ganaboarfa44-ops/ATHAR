import { useEffect, useRef } from 'react'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'
import EmptyState from './EmptyState.jsx'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'

/**
 * Friendly "something went wrong" screen shown by an ErrorBoundary.
 *
 * - variant="page": inside the normal layout (navbar and footer stay usable);
 *   "Back to Home" is an in-app link. Needs the router.
 * - variant="app": the whole app failed, so it stands alone with the logo and
 *   "Back to Home" does a full page load. Needs only the LanguageProvider.
 *
 * Users never see technical details; in development (`npm run dev`) the error
 * is shown in a collapsed box to help debugging.
 */
export default function ErrorFallback({ error, onRetry, variant = 'page' }) {
  const { t } = useLanguage()
  usePageTitle(t('errorBoundary.title'))
  const ref = useRef(null)

  // The element that had focus may be gone, so move focus to the message.
  useEffect(() => {
    ref.current?.focus()
  }, [])

  const homeLabel = t('errorBoundary.home')
  const home =
    variant === 'app' ? (
      <a href="/" className="btn btn--outline">
        {homeLabel}
      </a>
    ) : (
      // Clearing the error too covers a crash on the home page itself.
      <Link to="/" className="btn btn--outline" onClick={onRetry}>
        {homeLabel}
      </Link>
    )

  return (
    <div ref={ref} tabIndex={-1} role="alert" className={`container error-fallback error-fallback--${variant}`}>
      {variant === 'app' && (
        <div className="error-fallback__brand">
          <Logo size={44} />
        </div>
      )}
      <EmptyState
        icon="alert"
        headingLevel={1}
        title={t('errorBoundary.title')}
        text={t('errorBoundary.text')}
        action={
          <>
            <button type="button" className="btn btn--primary" onClick={onRetry}>
              <Icon name="reset" size={18} />
              {t('errorBoundary.retry')}
            </button>
            {home}
          </>
        }
      />
      {import.meta.env.DEV && error && (
        <details className="error-fallback__details" dir="ltr" lang="en">
          <summary>{t('errorBoundary.details')}</summary>
          <pre>{String(error.stack || error)}</pre>
        </details>
      )}
    </div>
  )
}
