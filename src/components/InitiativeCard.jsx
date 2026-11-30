import communityIllustration from '../assets/initiative-community.svg'
import educationIllustration from '../assets/initiative-education.svg'
import environmentIllustration from '../assets/initiative-environment.svg'
import healthIllustration from '../assets/initiative-health.svg'
import { useAuth } from '../auth/useAuth.js'
import { getGovernorate } from '../data/governorates.js'
import { initiativePath } from '../data/navigation.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'
import AvailabilityText from './AvailabilityText.jsx'
import EventDate from './EventDate.jsx'
import Icon from './Icon.jsx'

const CATEGORY_ILLUSTRATIONS = {
  environment: environmentIllustration,
  community: communityIllustration,
  education: educationIllustration,
  health: healthIllustration,
}

/** Local, category-themed illustration used without external image requests. */
export function InitiativeVisual({ category, className = '' }) {
  return (
    <div className={`card__media card__media--${category} ${className}`} aria-hidden="true">
      <img className="card__illustration" src={CATEGORY_ILLUSTRATIONS[category] ?? communityIllustration} alt="" />
    </div>
  )
}

/**
 * Initiative summary card. `footer` replaces the default "View Details" link
 * (used by My Initiatives to add a cancel action).
 *
 * A "Joined" badge appears beside the category when the logged-in volunteer
 * has joined this initiative (`showJoinedBadge={false}` hides it, e.g. where
 * the card already says so).
 */
export default function InitiativeCard({ initiative, headingLevel = 3, footer, className = '', showJoinedBadge = true }) {
  const { t, pick } = useLanguage()
  const { getAvailability, getRegistration } = useAuth()
  const { id, category, title, summary, governorate, date } = initiative
  const availability = getAvailability(initiative)
  const joined = showJoinedBadge && Boolean(getRegistration(id))
  const titleId = `initiative-${id}-title`
  const Heading = `h${headingLevel}`

  return (
    <article className={`card ${className}`} aria-labelledby={titleId}>
      <InitiativeVisual category={category} />

      <div className="card__body">
        <div className="card__tags">
          <span className={`tag tag--${category}`}>{t(`categories.${category}`)}</span>
          {joined && (
            <span className="card__badge card__badge--joined">
              <Icon name="check" size={14} />
              {t('join.joinedBadge')}
            </span>
          )}
        </div>
        <Heading id={titleId} className="card__title">
          {pick(title)}
        </Heading>
        <p className="card__summary">{pick(summary)}</p>

        <ul className="card__meta">
          <li>
            <Icon name="pin" size={16} />
            <span className="visually-hidden">{t('initiatives.governorateLabel')}: </span>
            {pick(getGovernorate(governorate))}
          </li>
          <li>
            <Icon name="calendar" size={16} />
            <span className="visually-hidden">{t('initiatives.dateLabel')}: </span>
            <EventDate date={date} />
          </li>
          <li className={`card__availability card__availability--${availability.status}`}>
            <Icon name="users" size={16} />
            <span className="visually-hidden">{t('initiatives.availabilityLabel')}: </span>
            <AvailabilityText availability={availability} />
          </li>
        </ul>

        {footer ?? (
          <Link to={initiativePath(id)} className="card__action" aria-describedby={titleId}>
            {t('initiatives.viewDetails')}
            <Icon name="arrow" size={16} flip />
          </Link>
        )}
      </div>
    </article>
  )
}
