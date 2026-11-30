import { useCallback, useEffect, useMemo, useState } from 'react'
import { LanguageContext } from './LanguageContext.js'
import { DEFAULT_LANGUAGE, LANGUAGES, translations } from './translations.js'

const STORAGE_KEY = 'athar.language'

function readStoredLanguage() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored && LANGUAGES[stored] ? stored : DEFAULT_LANGUAGE
  } catch {
    // localStorage can be unavailable (privacy mode, disabled storage)
    return DEFAULT_LANGUAGE
  }
}

/** Resolve a dotted key such as "nav.home" inside a dictionary. */
function lookup(dictionary, key) {
  return key
    .split('.')
    .reduce((node, part) => (node == null ? undefined : node[part]), dictionary)
}

function interpolate(text, params) {
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] !== undefined ? String(params[name]) : match,
  )
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readStoredLanguage)
  const config = LANGUAGES[language]

  // Keep <html lang/dir> and storage in sync with the language.
  // (Each page sets its own tab title with usePageTitle.)
  useEffect(() => {
    const root = document.documentElement
    root.lang = config.code
    root.dir = config.dir
    try {
      window.localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // Ignore storage failures; the language still applies for this session.
    }
  }, [language, config])

  const setLanguage = useCallback((next) => {
    if (LANGUAGES[next]) setLanguageState(next)
  }, [])

  const t = useCallback(
    (key, params) => {
      const value =
        lookup(translations[language], key) ??
        lookup(translations[DEFAULT_LANGUAGE], key)
      if (value === undefined) {
        if (import.meta.env.DEV) console.warn(`[i18n] Missing key: ${key}`)
        return key
      }
      let text = value
      let values = params
      if (params && typeof params.count === 'number') {
        // Plural forms: { one, other } in English; zero/one/two/few/many/other in Arabic.
        if (typeof value === 'object') {
          const form = new Intl.PluralRules(config.locale).select(params.count)
          text = value[form] ?? value.other
        }
        values = { ...params, count: new Intl.NumberFormat(config.locale).format(params.count) }
      }
      return typeof text === 'string' ? interpolate(text, values) : text
    },
    [language, config.locale],
  )

  /** Pick the current language from a bilingual value: { en: '...', ar: '...' } */
  const pick = useCallback(
    (value) => (value && typeof value === 'object' ? value[language] ?? value[DEFAULT_LANGUAGE] : value),
    [language],
  )

  const formatNumber = useCallback(
    (value, options) => new Intl.NumberFormat(config.locale, options).format(value),
    [config.locale],
  )

  const formatDate = useCallback(
    (isoDate, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
      // "YYYY-MM-DD" is parsed as a local calendar date (no timezone day shift);
      // full timestamps ("…T…Z", e.g. when a user joined) are used as-is.
      new Intl.DateTimeFormat(config.locale, options).format(
        new Date(isoDate.includes('T') ? isoDate : `${isoDate}T00:00:00`),
      ),
    [config.locale],
  )

  const value = useMemo(
    () => ({
      language,
      dir: config.dir,
      isRTL: config.dir === 'rtl',
      languages: LANGUAGES,
      setLanguage,
      t,
      pick,
      formatNumber,
      formatDate,
    }),
    [language, config.dir, setLanguage, t, pick, formatNumber, formatDate],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
