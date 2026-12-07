import WhyAthar from '../components/WhyAthar.jsx'
import TeamCarousel from '../components/TeamCarousel.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'

export default function AboutPage() {
  const { t } = useLanguage()
  usePageTitle(t('nav.about'))
  return (
    <>
      <WhyAthar />
      <TeamCarousel />
    </>
  )
}
