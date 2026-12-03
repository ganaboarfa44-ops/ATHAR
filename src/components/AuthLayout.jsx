import { useAuth } from '../auth/useAuth.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useNotice } from '../notice/useNotice.js'
import Link from '../router/Link.jsx'
import { redirectReasonKey } from '../utils/redirect.js'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'

/** "Log in to join this initiative…" — explains why the visitor was sent here. */
export function RedirectReason({ search }) {
  const { t } = useLanguage()
  const reason = redirectReasonKey(search)
  if (!reason) return null
  return (
    <p className="auth__reason">
      <Icon name="lock" size={18} />
      {t(`auth.${reason}`)}
    </p>
  )
}

/** Shown when /login or /register is opened while a session is active. */
export function AlreadyLoggedIn({ target }) {
  const { t } = useLanguage()
  const { logout } = useAuth()
  const notify = useNotice()

  const handleLogout = async () => {
    try {
      await logout()
      notify('notices.logout', { tone: 'success' })
    } catch {
      notify('notices.logoutFailed', { tone: 'error' })
    }
  }

  return (
    <div className="auth__already">
      <Link to={target} className="btn btn--primary">
        {t('auth.continue')}
        <Icon name="arrow" size={18} flip />
      </Link>
      <button type="button" className="btn btn--outline" onClick={handleLogout}>
        <Icon name="logout" size={18} flip />
        {t('nav.logout')}
      </button>
    </div>
  )
}

const BENEFITS = [
  { key: 'benefitJoin', icon: 'handshake' },
  { key: 'benefitTrack', icon: 'chart' },
  { key: 'benefitLanguage', icon: 'globe' },
]

/** Two-column shell shared by the Login and Register pages. */
export default function AuthLayout({ titleId, eyebrow, title, description, notice, children }) {
  const { t } = useLanguage()

  return (
    <div className="auth">
      <div className="container">
        <div className="auth__grid">
          <aside className="auth__aside" aria-label={t('auth.asideLabel')}>
            <Logo size={44} light />
            <p className="auth__aside-title">{t('auth.asideTitle')}</p>
            <ul className="auth__benefits">
              {BENEFITS.map((item) => (
                <li key={item.key}>
                  <span className="auth__benefit-icon">
                    <Icon name={item.icon} size={18} />
                  </span>
                  {t(`auth.${item.key}`)}
                </li>
              ))}
            </ul>
          </aside>

          <section className="auth__card" aria-labelledby={titleId}>
            <header className="auth__header">
              <p className="eyebrow">{eyebrow}</p>
              <h1 id={titleId} className="auth__title">
                {title}
              </h1>
              <p className="auth__description">{description}</p>
            </header>

            {notice}

            <div className="auth__demo" role="note">
              <Icon name="info" size={18} />
              <p>
                <strong>{t('auth.passwordNoticeTitle')}</strong> {t('auth.passwordNoticeText')}
              </p>
            </div>

            {children}
          </section>
        </div>
      </div>
    </div>
  )
}
