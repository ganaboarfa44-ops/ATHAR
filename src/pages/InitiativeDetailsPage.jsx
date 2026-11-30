import { useAuth } from '../auth/useAuth.js'
import AvailabilityText from '../components/AvailabilityText.jsx'
import EmptyState from '../components/EmptyState.jsx'
import EventDate from '../components/EventDate.jsx'
import Icon from '../components/Icon.jsx'
import InitiativeCard, { InitiativeVisual } from '../components/InitiativeCard.jsx'
import JoinPanel from '../components/JoinPanel.jsx'
import { getGovernorate } from '../data/governorates.js'
import { getInitiativeById, initiatives } from '../data/initiatives.js'
import { EXPLORE_PATH } from '../data/navigation.js'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'
import { getCapacity } from '../utils/availability.js'
import './InitiativeDetailsPage.css'

/**
 * Initiative details (sample data) with the Join / Cancel registration panel.
 */
export default function InitiativeDetailsPage({ params }) {
  const { t, pick } = useLanguage()
  const { getAvailability } = useAuth()
  const initiative = getInitiativeById(params.id)
  usePageTitle(initiative ? pick(initiative.title) : t('details.notFoundTitle'))

  if (!initiative) {
    return (
      <div className="container details-missing">
        <EmptyState
          icon="compass"
          headingLevel={1}
          title={t('details.notFoundTitle')}
          text={t('details.notFoundText')}
          action={
            <Link to={EXPLORE_PATH} className="btn btn--primary">
              <Icon name="back" size={18} flip />
              {t('details.back')}
            </Link>
          }
        />
      </div>
    )
  }

  const { category, title, summary, description, governorate, date, durationHours } = initiative
  const categoryLabel = t(`categories.${category}`)
  const availability = getAvailability(initiative)
  // Plural strings need a real number; bad or missing data shows "Not specified".
  const capacity = getCapacity(initiative)
  const hours = Number.isFinite(durationHours) && durationHours > 0 ? durationHours : null
  const related = initiatives.filter((item) => item.category === category && item.id !== initiative.id).slice(0, 3)

  return (
    <article className="details" aria-labelledby="details-title">
      <div className="container">
        <nav className="breadcrumb" aria-label={t('details.breadcrumbLabel')}>
          <ol>
            <li>
              <Link to="/">{t('nav.home')}</Link>
            </li>
            <li>
              <Link to={EXPLORE_PATH}>{t('nav.explore')}</Link>
            </li>
            <li aria-current="page">{pick(title)}</li>
          </ol>
        </nav>

        <div className="details__layout">
          <div className="details__main">
            <InitiativeVisual category={category} className="details__visual" />

            <span className={`tag tag--${category}`}>{categoryLabel}</span>
            <h1 id="details-title" className="details__title">
              {pick(title)}
            </h1>
            <p className="details__lead">{pick(summary)}</p>

            <p className="details__note">
              <Icon name="info" size={16} />
              {t('details.sampleNote')}
            </p>

            <section className="details__section" aria-labelledby="details-about">
              <h2 id="details-about">{t('details.about')}</h2>
              <p>{pick(description)}</p>
            </section>
          </div>

          <aside className="details__aside">
            <section className="details__panel" aria-labelledby="details-overview">
              <h2 id="details-overview" className="details__panel-title">
                {t('details.overview')}
              </h2>
              <dl className="details__facts">
                <div>
                  <dt>
                    <Icon name="sparkles" size={18} />
                    {t('initiatives.categoryLabel')}
                  </dt>
                  <dd>{categoryLabel}</dd>
                </div>
                <div>
                  <dt>
                    <Icon name="pin" size={18} />
                    {t('initiatives.governorateLabel')}
                  </dt>
                  <dd>{pick(getGovernorate(governorate))}</dd>
                </div>
                <div>
                  <dt>
                    <Icon name="calendar" size={18} />
                    {t('initiatives.dateLabel')}
                  </dt>
                  <dd>
                    <EventDate date={date} options={{ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }} />
                  </dd>
                </div>
                <div>
                  <dt>
                    <Icon name="clock" size={18} />
                    {t('details.duration')}
                  </dt>
                  <dd>{hours === null ? t('details.notSpecified') : t('details.durationValue', { count: hours })}</dd>
                </div>
                <div>
                  <dt>
                    <Icon name="users" size={18} />
                    {t('details.volunteersNeeded')}
                  </dt>
                  <dd>{capacity === null ? t('details.notSpecified') : t('details.volunteersValue', { count: capacity })}</dd>
                </div>
                <div className="details__availability">
                  <dt>
                    <Icon name="handshake" size={18} />
                    {t('details.spotsLeft')}
                  </dt>
                  <dd>
                    <AvailabilityText availability={availability} />
                  </dd>
                </div>
              </dl>
            </section>

            <JoinPanel initiative={initiative} availability={availability} />
          </aside>
        </div>

        {related.length > 0 && (
          <section className="details__related" aria-labelledby="details-related">
            <h2 id="details-related" className="details__related-title">
              {t('details.related', { category: categoryLabel })}
            </h2>
            <div className="cards-grid cards-grid--3">
              {related.map((item) => (
                <InitiativeCard key={item.id} initiative={item} />
              ))}
            </div>
          </section>
        )}

        <Link to={EXPLORE_PATH} className="details__back">
          <Icon name="back" size={18} flip />
          {t('details.back')}
        </Link>
      </div>
    </article>
  )
}
