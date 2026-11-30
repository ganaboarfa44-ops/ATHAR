import { useContext } from 'react'
import { LanguageContext } from './LanguageContext.js'

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used inside <LanguageProvider>')
  }
  return context
}
