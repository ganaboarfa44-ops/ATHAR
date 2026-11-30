import CallToAction from '../components/CallToAction.jsx'
import FeaturedInitiatives from '../components/FeaturedInitiatives.jsx'
import Hero from '../components/Hero.jsx'
import Stats from '../components/Stats.jsx'
import WhyAthar from '../components/WhyAthar.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'

export default function HomePage() {
  usePageTitle()

  return (
    <>
      <Hero />
      <Stats />
      <FeaturedInitiatives />
      <WhyAthar />
      <CallToAction />
    </>
  )
}
