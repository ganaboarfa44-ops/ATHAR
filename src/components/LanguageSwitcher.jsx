import { useLanguage } from '../i18n/useLanguage.js'

/**
 * EN | AR segmented switcher. Each option is a real <button> with
 * aria-pressed, so it is reachable by Tab and operable with Enter/Space.
 */
export default function LanguageSwitcher({ className = '' }) {
  const { language, languages, setLanguage, t } = useLanguage()

  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={t('language.groupLabel')}>
      {Object.values(languages).map((option, index) => (
        <span key={option.code} className="lang-switch__item">
          {index > 0 && (
            <span className="lang-switch__divider" aria-hidden="true">
              |
            </span>
          )}
          <button
            type="button"
            className="lang-switch__btn"
            aria-pressed={language === option.code}
            aria-label={t('language.switchTo', { name: option.name })}
            lang={option.code}
            onClick={() => setLanguage(option.code)}
          >
            {option.label}
          </button>
        </span>
      ))}
    </div>
  )
}
