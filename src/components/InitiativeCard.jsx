import { getGovernorate } from '../data/governorates.js'
import { initiativePath } from '../data/navigation.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'
import Icon from './Icon.jsx'

const CATEGORY_ICONS = {
  environment: 'leaf',
  community: 'heart',
  education: 'book',
  health: 'health',
}

/** Category-themed visual used instead of a photo (no external images needed). */
export function InitiativeVisual({ category, size = 56, className = '' }) {
  const { t } = useLanguage()
  return (
    <div className={`card__media card__media--${category} ${className}`} aria-hidden="true">
      <Icon name={CATEGORY_ICONS[category] ?? 'sparkles'} size={size} />
      <span className="card__sample">{t('initiatives.sampleBadge')}</span>
    </div>
  )
}

/**
 * Initiative summary card. `footer` replaces the default "View Details" link
 * (used by My Initiatives to add a cancel action).
 */
export default function InitiativeCard({ initiative, headingLevel = 3, footer, className = '' }) {
  const { t, pick, formatDate } = useLanguage()
  const { id, category, title, summary, governorate, date } = initiative
  const titleId = `initiative-${id}-title`
  const Heading = `h${headingLevel}`

  return (
    <article className={`card ${className}`} aria-labelledby={titleId}>
      <InitiativeVisual category={category} />

      <div className="card__body">
        <span className={`tag tag--${category}`}>{t(`categories.${category}`)}</span>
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
            <time dateTime={date}>{formatDate(date)}</time>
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
