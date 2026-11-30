import { useMemo, useRef } from 'react'
import EmptyState from '../components/EmptyState.jsx'
import Icon from '../components/Icon.jsx'
import InitiativeCard from '../components/InitiativeCard.jsx'
import InitiativeFilters from '../components/InitiativeFilters.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { governorates } from '../data/governorates.js'
import { CATEGORIES, initiatives } from '../data/initiatives.js'
import { EXPLORE_PATH } from '../data/navigation.js'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useRouter } from '../router/useRouter.js'
import { compareEventDates, isPastEvent, parseEventDate } from '../utils/availability.js'
import { filterInitiatives } from '../utils/search.js'
import './ExplorePage.css'

const GOVERNORATE_IDS = new Set(governorates.map((gov) => gov.id))

/** Read and validate filters from the URL (?q=&category=&governorate=). */
function readFilters(search) {
  const params = new URLSearchParams(search)
  const category = params.get('category') ?? ''
  const governorate = params.get('governorate') ?? ''
  return {
    query: params.get('q') ?? '',
    category: CATEGORIES.includes(category) ? category : '',
    governorate: GOVERNORATE_IDS.has(governorate) ? governorate : '',
  }
}

// Upcoming initiatives first, then ended ones, then those without a valid date;
// earliest first within each group. The list never opens with an ended initiative.
const dateGroup = (date) => (parseEventDate(date) === null ? 2 : isPastEvent(date) ? 1 : 0)
const byDate = (a, b) => dateGroup(a.date) - dateGroup(b.date) || compareEventDates(a.date, b.date)

export default function ExplorePage() {
  const { t } = useLanguage()
  const { location, navigate } = useRouter()
  const searchRef = useRef(null)
  usePageTitle(t('explore.title'))

  // Filters live in the URL so they survive "Back" from a details page,
  // a refresh, and can be shared as a link.
  const { query, category, governorate } = readFilters(location.search)
  const hasFilters = Boolean(query.trim() || category || governorate)

  const results = useMemo(
    () => filterInitiatives(initiatives, { query, category, governorate }).sort(byDate),
    [query, category, governorate],
  )

  const updateFilters = (changes) => {
    const params = new URLSearchParams(location.search)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) params.set(key, value)
      else params.delete(key)
    })
    const qs = params.toString()
    navigate(`${EXPLORE_PATH}${qs ? `?${qs}` : ''}`, { replace: true, scroll: false })
  }

  const resetFilters = () => {
    navigate(EXPLORE_PATH, { replace: true, scroll: false })
    searchRef.current?.focus()
  }

  return (
    <>
      <PageHeader
        id="explore-title"
        eyebrow={t('explore.eyebrow')}
        title={t('explore.title')}
        description={t('explore.description')}
      >
        <p className="page-header__note">
          <Icon name="info" size={16} />
          {t('explore.demoNote')}
        </p>
      </PageHeader>

      <section className="explore" aria-label={t('explore.title')}>
        <div className="container">
          <InitiativeFilters
            query={query}
            category={category}
            governorate={governorate}
            onChange={updateFilters}
            onReset={resetFilters}
            hasFilters={hasFilters}
            resultCount={results.length}
            searchRef={searchRef}
          />

          {results.length > 0 ? (
            <div className="cards-grid cards-grid--3 explore__grid">
              {results.map((initiative) => (
                <InitiativeCard key={initiative.id} initiative={initiative} headingLevel={2} />
              ))}
            </div>
          ) : (
            <EmptyState
              title={t('explore.emptyTitle')}
              text={t('explore.emptyText')}
              action={
                <button type="button" className="btn btn--primary" onClick={resetFilters}>
                  <Icon name="reset" size={18} />
                  {t('explore.reset')}
                </button>
              }
            />
          )}
        </div>
      </section>
    </>
  )
}
