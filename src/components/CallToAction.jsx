import { useAuth } from '../auth/useAuth.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'
import { EXPLORE_PATH, MY_INITIATIVES_PATH, REGISTER_PATH } from '../data/navigation.js'
import Link from '../router/Link.jsx'

export default function CallToAction() {
  const { t } = useLanguage()
  const { user } = useAuth()

  return (
    <section id="join" className="section cta-section" aria-labelledby="cta-title">
      <div className="container">
        <div className="cta">
          <div className="cta__content">
            <h2 id="cta-title" className="cta__title">
              {t('cta.title')}
            </h2>
            <p className="cta__description">{t('cta.description')}</p>
            <div className="cta__actions">
              <Link to={EXPLORE_PATH} className="btn btn--accent btn--lg">
                {t('cta.primary')}
                <Icon name="arrow" size={18} flip />
              </Link>
              {user ? (
                <Link to={MY_INITIATIVES_PATH} className="btn btn--light-outline btn--lg">
                  {t('nav.myInitiatives')}
                </Link>
              ) : (
                <Link to={REGISTER_PATH} className="btn btn--light-outline btn--lg">
                  {t('cta.secondary')}
                </Link>
              )}
            </div>
            <p className="cta__note">
              <Icon name="info" size={16} />
              {t('cta.note')}
            </p>
          </div>
          <div className="cta__art" aria-hidden="true">
            <Icon name="heart" size={120} />
          </div>
        </div>
      </div>
    </section>
  )
}
