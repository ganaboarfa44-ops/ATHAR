import { useLanguage } from '../i18n/useLanguage.js'
import { parseEventDate } from '../utils/availability.js'

/**
 * An initiative's date as <time>, formatted for the active language.
 * A missing or invalid date shows "Date to be announced" instead of failing.
 */
export default function EventDate({ date, options }) {
  const { t, formatDate } = useLanguage()
  const day = parseEventDate(date)
  if (!day) return <span className="event-date--unknown">{t('initiatives.dateTBA')}</span>
  return <time dateTime={day}>{formatDate(day, options)}</time>
}
