import { useLanguage } from '../i18n/useLanguage.js'

/**
 * Short availability label for an initiative: "12 spots left", "Full",
 * "Ended" or "Not open yet" (no announced date), translated.
 * `availability` comes from useAuth().getAvailability().
 */
export default function AvailabilityText({ availability }) {
  const { t } = useLanguage()
  const { status, remaining } = availability

  let label
  if (status === 'ended') label = t('initiatives.ended')
  else if (status === 'unscheduled') label = t('initiatives.unscheduled')
  else if (status === 'full') label = t('initiatives.full')
  else if (remaining === null) label = t('initiatives.spotsOpen')
  else label = t('initiatives.spotsLeft', { count: remaining })

  return <span className={`availability availability--${status}`}>{label}</span>
}
