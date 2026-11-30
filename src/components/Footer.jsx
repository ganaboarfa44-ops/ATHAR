import { useAuth } from '../auth/useAuth.js'
import { LOGIN_PATH, MEMBER_LINK, NAV_LINKS, REGISTER_PATH } from '../data/navigation.js'
import Link from '../router/Link.jsx'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'

const REPOSITORY_URL = 'https://github.com/ganaboarfa44-ops/ATHAR'

export default function Footer() {
  const { t, formatNumber } = useLanguage()
  const { user } = useAuth()
  const year = formatNumber(new Date().getFullYear(), { useGrouping: false })

  return (
    <footer className="site-footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo size={40} light />
          <p className="footer__description">{t('footer.description')}</p>
        </div>

        <nav className="footer__col" aria-labelledby="footer-nav-title">
          <h2 id="footer-nav-title" className="footer__title">
            {t('footer.navTitle')}
          </h2>
          <ul className="footer__links">
            {NAV_LINKS.map((link) => (
              <li key={link.key}>
                <Link to={link.to}>{t(`nav.${link.key}`)}</Link>
              </li>
            ))}
            {user ? (
              <li>
                <Link to={MEMBER_LINK.to}>{t(`nav.${MEMBER_LINK.key}`)}</Link>
              </li>
            ) : (
              <>
                <li>
                  <Link to={LOGIN_PATH}>{t('nav.login')}</Link>
                </li>
                <li>
                  <Link to={REGISTER_PATH}>{t('nav.join')}</Link>
                </li>
              </>
            )}
          </ul>
        </nav>

        <div className="footer__col">
          <h2 className="footer__title">{t('footer.projectTitle')}</h2>
          <p className="footer__text">{t('footer.projectText')}</p>
          <a className="footer__repo" href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
            <Icon name="github" size={18} />
            {t('footer.repository')}
          </a>
        </div>
      </div>

      <div className="container footer__bottom">
        <p>{t('footer.rights', { year })}</p>
        <button
          type="button"
          className="footer__top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <Icon name="arrowUp" size={16} />
          {t('footer.backToTop')}
        </button>
      </div>
    </footer>
  )
}
