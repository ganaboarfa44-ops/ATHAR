import { useEffect } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'

/**
 * Set the browser tab title for the current page, in the active language.
 * Pass a page name ("Explore Volunteer Opportunities") or nothing for the
 * default site title.
 */
export function usePageTitle(pageTitle) {
  const { t } = useLanguage()
  const siteTitle = t('meta.title')

  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | ATHAR` : siteTitle
  }, [pageTitle, siteTitle])
}
