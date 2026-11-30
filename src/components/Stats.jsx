import { demoStats } from '../data/initiatives.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'

export default function Stats() {
  const { t, formatNumber } = useLanguage()

  return (
    <section className="stats" aria-labelledby="stats-title">
      <div className="container">
        <div className="stats__card">
          <div className="stats__header">
            <h2 id="stats-title" className="stats__title">
              {t('stats.title')}
            </h2>
            <span className="badge badge--demo">
              <Icon name="info" size={14} />
              {t('stats.demoBadge')}
            </span>
          </div>

          <dl className="stats__grid">
            {demoStats.map((stat) => (
              <div key={stat.id} className="stat">
                <span className="stat__icon">
                  <Icon name={stat.icon} size={22} />
                </span>
                <dt className="stat__label">{t(`stats.${stat.id}`)}</dt>
                <dd className="stat__value">
                  {formatNumber(stat.value)}
                  {stat.suffix}
                </dd>
              </div>
            ))}
          </dl>

          <p className="stats__note">{t('stats.demoNote')}</p>
        </div>
      </div>
    </section>
  )
}
