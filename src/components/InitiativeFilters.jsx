import { useMemo } from 'react'
import { governorates } from '../data/governorates.js'
import { CATEGORIES } from '../data/initiatives.js'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'

/**
 * Search box + governorate select + category chips + reset.
 * Fully controlled: the parent owns the values (kept in the URL query string).
 */
export default function InitiativeFilters({
  query,
  category,
  governorate,
  onChange,
  onReset,
  hasFilters,
  resultCount,
  searchRef,
}) {
  const { t, language, languages } = useLanguage()

  // Governorates sorted alphabetically in the active language.
  const governorateOptions = useMemo(() => {
    const collator = new Intl.Collator(languages[language].locale)
    return [...governorates].sort((a, b) => collator.compare(a[language], b[language]))
  }, [language, languages])

  return (
    <form
      className="filters"
      role="search"
      aria-label={t('explore.filtersLabel')}
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="filters__row">
        <div className="field field--search">
          <label htmlFor="initiative-search" className="visually-hidden">
            {t('explore.searchLabel')}
          </label>
          <Icon name="search" size={20} className="field__icon" />
          <input
            ref={searchRef}
            id="initiative-search"
            type="search"
            className="field__input"
            placeholder={t('explore.searchPlaceholder')}
            value={query}
            onChange={(event) => onChange({ q: event.target.value })}
            autoComplete="off"
            enterKeyHint="search"
          />
          {query && (
            <button
              type="button"
              className="field__clear"
              onClick={() => {
                onChange({ q: '' })
                searchRef?.current?.focus()
              }}
              aria-label={t('explore.clearSearch')}
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        <div className="field field--select">
          <label htmlFor="initiative-governorate" className="visually-hidden">
            {t('explore.governorateLabel')}
          </label>
          <Icon name="pin" size={18} className="field__icon" />
          <select
            id="initiative-governorate"
            className="field__input field__select"
            value={governorate}
            onChange={(event) => onChange({ governorate: event.target.value })}
          >
            <option value="">{t('explore.allGovernorates')}</option>
            {governorateOptions.map((gov) => (
              <option key={gov.id} value={gov.id}>
                {gov[language]}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={18} className="field__chevron" />
        </div>
      </div>

      <div className="filters__row filters__row--secondary">
        <div className="chips" role="group" aria-label={t('explore.categoryLabel')}>
          {['', ...CATEGORIES].map((value) => (
            <button
              key={value || 'all'}
              type="button"
              className={`chip ${value ? `chip--${value}` : ''}`}
              aria-pressed={category === value}
              onClick={() => onChange({ category: value })}
            >
              {value ? t(`categories.${value}`) : t('explore.allCategories')}
            </button>
          ))}
        </div>

        <div className="filters__summary">
          <p className="filters__count" role="status" aria-live="polite">
            {t('explore.results', { count: resultCount })}
          </p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onReset} disabled={!hasFilters}>
            <Icon name="reset" size={16} />
            {t('explore.reset')}
          </button>
        </div>
      </div>
    </form>
  )
}
