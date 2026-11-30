import { featuredInitiatives } from '../data/initiatives.js'
import { EXPLORE_PATH } from '../data/navigation.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'
import Icon from './Icon.jsx'
import InitiativeCard from './InitiativeCard.jsx'
import SectionHeading from './SectionHeading.jsx'

export default function FeaturedInitiatives() {
  const { t } = useLanguage()

  return (
    <section id="initiatives" className="section" aria-labelledby="initiatives-title">
      <div className="container">
        <SectionHeading
          id="initiatives-title"
          eyebrow={t('initiatives.eyebrow')}
          title={t('initiatives.title')}
          description={t('initiatives.description')}
        />
        <div className="cards-grid">
          {featuredInitiatives.map((initiative) => (
            <InitiativeCard key={initiative.id} initiative={initiative} />
          ))}
        </div>
        <div className="section-actions">
          <Link to={EXPLORE_PATH} className="btn btn--outline btn--lg">
            {t('initiatives.viewAll')}
            <Icon name="arrow" size={18} flip />
          </Link>
        </div>
      </div>
    </section>
  )
}
