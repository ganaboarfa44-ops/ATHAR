import { useContext } from 'react'
import { LanguageContext } from './LanguageContext.js'

/**
 * Access the active language and translation helpers.
 *
 *   const { t, pick, language, dir, setLanguage, formatNumber, formatDate } = useLanguage()
 *   t('nav.home')                    -> translated UI string
 *   pick({ en: 'Cairo', ar: 'القاهرة' }) -> value for the active language (content data)
 */
export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used inside <LanguageProvider>')
  }
  return context
}
