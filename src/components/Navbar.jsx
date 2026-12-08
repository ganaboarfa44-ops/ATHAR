import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'
import LanguageSwitcher from './LanguageSwitcher.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import Logo from './Logo.jsx'
import { useAuth } from '../auth/useAuth.js'
import {
  ACCOUNT_LINK,
  LOGIN_PATH,
  MEMBER_LINK,
  NAV_LINKS,
  PROTECTED_PATHS,
  REGISTER_PATH,
} from '../data/navigation.js'
import { useNotice } from '../notice/useNotice.js'
import Link from '../router/Link.jsx'
import { useRouter } from '../router/useRouter.js'

const DESKTOP_QUERY = '(min-width: 960px)'

/** First letter of the user's name for the avatar circle. */
const initialOf = (name) => Array.from(name.trim())[0]?.toUpperCase() ?? '?'

export default function Navbar() {
  const { t } = useLanguage()
  const { location, navigate } = useRouter()
  const { user, logout } = useAuth()
  const notify = useNotice()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const toggleRef = useRef(null)

  // Elevate the header once the page has scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu on Escape and when resizing up to desktop.
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        toggleRef.current?.focus()
      }
    }
    const media = window.matchMedia(DESKTOP_QUERY)
    const onMedia = (event) => event.matches && setMenuOpen(false)
    document.addEventListener('keydown', onKey)
    media.addEventListener('change', onMedia)
    document.body.classList.add('no-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      media.removeEventListener('change', onMedia)
      document.body.classList.remove('no-scroll')
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  const handleLogout = async () => {
    closeMenu()
    setLoggingOut(true)
    try {
      await logout()
      // Leave members-only pages first so the visitor isn't sent to Login.
      if (PROTECTED_PATHS.includes(location.pathname)) navigate('/')
      notify('notices.logout', { tone: 'success' })
    } catch {
      notify('notices.logoutFailed', { tone: 'error' })
    } finally {
      setLoggingOut(false)
    }
  }

  const links = user ? [...NAV_LINKS, MEMBER_LINK, ACCOUNT_LINK] : NAV_LINKS

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'is-open' : ''}`}>
      <div className="container nav">
        <Link to="/" className="nav__brand" aria-label={t('nav.homeLink')} onClick={closeMenu}>
          <Logo size={38} />
        </Link>

        <nav id="primary-navigation" className="nav__panel" aria-label={t('nav.mainLabel')}>
          <ul className="nav__links">
            {links.map((link) => {
              const active = link.match(location.pathname) && !(link.key === 'home' && location.hash)
              return (
                <li key={link.key}>
                  <Link
                    to={link.to}
                    className={`nav__link ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeMenu}
                  >
                    {t(`nav.${link.key}`)}
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="nav__actions">
            <ThemeToggle className="theme-toggle--desktop" />
            <LanguageSwitcher />
            {user ? (
              <>
                <p className="nav__user">
                  <span className="nav__avatar" aria-hidden="true">
                    {initialOf(user.name)}
                  </span>
                  <span className="nav__user-text">
                    <span className="nav__user-label">{t('nav.loggedInAs')} </span>
                    <span className="nav__user-name">{user.name}</span>
                  </span>
                </p>
                <button type="button" className="btn btn--ghost" onClick={handleLogout} disabled={loggingOut}>
                  <Icon name="logout" size={18} flip />
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link
                  to={LOGIN_PATH}
                  className="btn btn--ghost"
                  aria-current={location.pathname === LOGIN_PATH ? 'page' : undefined}
                  onClick={closeMenu}
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to={REGISTER_PATH}
                  className="btn btn--accent"
                  aria-current={location.pathname === REGISTER_PATH ? 'page' : undefined}
                  onClick={closeMenu}
                >
                  {t('nav.join')}
                </Link>
              </>
            )}
          </div>
        </nav>

        <div className="nav__mobile-tools">
          <LanguageSwitcher className="lang-switch--compact" />
          <ThemeToggle className="theme-toggle--mobile" />
          <button
            ref={toggleRef}
            type="button"
            className="nav__toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={24} />
          </button>
        </div>
      </div>
      <div className="nav__backdrop" aria-hidden="true" onClick={closeMenu} />
    </header>
  )
}
