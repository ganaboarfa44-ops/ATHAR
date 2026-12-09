import { useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import heroImage from '../assets/hero-community.svg'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'
import { EXPLORE_PATH, MY_INITIATIVES_PATH, REGISTER_PATH } from '../data/navigation.js'
import Link from '../router/Link.jsx'

export default function Hero() {
  const { t } = useLanguage()
  const { user } = useAuth()
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="container hero__grid">
        <div className="hero__content">
          <p className="eyebrow eyebrow--pill">
            <Icon name="heart" size={16} />
            {t('hero.eyebrow')}
          </p>
          <h1 id="hero-title" className="hero__title">
            <span>{t('hero.titleLead')}</span>{' '}
            <span className="hero__title-accent">{t('hero.titleAccent')}</span>
          </h1>
          <p className="hero__description">{t('hero.description')}</p>
          <div className="hero__actions">
            <Link to={EXPLORE_PATH} className="btn btn--primary btn--lg">
              {t('hero.primaryCta')}
              <Icon name="arrow" size={18} flip />
            </Link>
            {user ? (
              <Link to={MY_INITIATIVES_PATH} className="btn btn--outline btn--lg">
                {t('nav.myInitiatives')}
              </Link>
            ) : (
              <Link to={REGISTER_PATH} className="btn btn--outline btn--lg">
                {t('hero.secondaryCta')}
              </Link>
            )}
          </div>
        </div>

        <div className="hero__visual">
          <div className="hero__frame">
            {imageFailed ? (
              <div className="hero__fallback" role="img" aria-label={t('hero.imageAlt')}>
                <Icon name="users" size={64} />
                <span>{t('hero.fallbackText')}</span>
              </div>
            ) : (
              <img
                src={heroImage}
                alt={t('hero.imageAlt')}
                width="560"
                height="520"
                className="hero__image"
                onError={() => setImageFailed(true)}
              />
            )}
          </div>

          <div className="hero__chip hero__chip--top" aria-hidden="true">
            <span className="hero__chip-icon hero__chip-icon--green">
              <Icon name="leaf" size={18} />
            </span>
            <span>
              <strong>{t('hero.chipCleanup')}</strong>
              <small>{t('hero.chipCleanupMeta')}</small>
            </span>
          </div>
          <div className="hero__chip hero__chip--bottom" aria-hidden="true">
            <span className="hero__chip-icon hero__chip-icon--orange">
              <Icon name="clock" size={18} />
            </span>
            <span>
              <strong>{t('hero.chipImpact')}</strong>
              <small>{t('hero.chipImpactMeta')}</small>
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
