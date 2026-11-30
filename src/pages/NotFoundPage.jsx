import EmptyState from '../components/EmptyState.jsx'
import { EXPLORE_PATH } from '../data/navigation.js'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'

export default function NotFoundPage() {
  const { t } = useLanguage()
  usePageTitle(t('notFound.title'))

  return (
    <div className="container details-missing">
      <EmptyState
        icon="map"
        headingLevel={1}
        title={t('notFound.title')}
        text={t('notFound.text')}
        action={
          <>
            <Link to="/" className="btn btn--primary">
              {t('notFound.home')}
            </Link>
            <Link to={EXPLORE_PATH} className="btn btn--outline">
              {t('notFound.explore')}
            </Link>
          </>
        }
      />
    </div>
  )
}
