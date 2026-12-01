import { useState } from 'react'
import { CATEGORIES, featuredInitiatives, initiatives } from '../data/initiatives.js'
import { EXPLORE_PATH } from '../data/navigation.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Link from '../router/Link.jsx'
import Icon from './Icon.jsx'
import InitiativeCard from './InitiativeCard.jsx'
import SectionHeading from './SectionHeading.jsx'

const CATEGORY_ICONS = {
  education: 'book',
  environment: 'leaf',
  health: 'health',
  community: 'heart',
}

export default function FeaturedInitiatives() {
  const { t } = useLanguage()
  const [selectedCategory, setSelectedCategory] = useState(null)
  const visibleInitiatives = selectedCategory
    ? initiatives.filter((initiative) => initiative.category === selectedCategory)
    : featuredInitiatives
  const explorePath = selectedCategory
    ? `${EXPLORE_PATH}?category=${encodeURIComponent(selectedCategory)}`
    : EXPLORE_PATH

  return (
    <section id="initiatives" className="section" aria-labelledby="initiatives-title">
      <div className="container">
        <SectionHeading
          id="initiatives-title"
          eyebrow={t('initiatives.eyebrow')}
          title={t('initiatives.title')}
          description={t('initiatives.description')}
        />
        <div className="featured-category-filter">
          <p id="featured-category-label" className="featured-category-filter__label">
            {t('initiatives.filterLabel')}
          </p>
          <div className="featured-category-filter__options" role="group" aria-labelledby="featured-category-label">
            <button
              type="button"
              className="featured-category-filter__button"
              aria-pressed={selectedCategory === null}
              onClick={() => setSelectedCategory(null)}
            >
              {t('explore.allCategories')}
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                className="featured-category-filter__button"
                aria-pressed={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
              >
                <Icon name={CATEGORY_ICONS[category]} size={17} />
                {t(`categories.${category}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="cards-grid">
          {visibleInitiatives.map((initiative) => (
            <InitiativeCard key={initiative.id} initiative={initiative} />
          ))}
        </div>
        <div className="section-actions">
          <Link to={explorePath} className="btn btn--outline btn--lg">
            {t('initiatives.viewAll')}
            <Icon name="arrow" size={18} flip />
          </Link>
        </div>
      </div>
    </section>
  )
}
