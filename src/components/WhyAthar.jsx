import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'
import SectionHeading from './SectionHeading.jsx'

const FEATURES = [
  { key: 'discover', icon: 'compass' },
  { key: 'connect', icon: 'handshake' },
  { key: 'track', icon: 'chart' },
  { key: 'celebrate', icon: 'award' },
]

export default function WhyAthar() {
  const { t } = useLanguage()

  return (
    <section id="about" className="section section--tinted" aria-labelledby="about-title">
      <div className="container">
        <SectionHeading
          id="about-title"
          eyebrow={t('why.eyebrow')}
          title={t('why.title')}
          description={t('why.description')}
          titleAs="h1"
        />
        <ul className="features">
          {FEATURES.map((feature, index) => (
            <li key={feature.key} className="feature">
              <span className={`feature__icon feature__icon--${index % 2 ? 'teal' : 'green'}`}>
                <Icon name={feature.icon} size={26} />
              </span>
              <h3 className="feature__title">{t(`why.${feature.key}Title`)}</h3>
              <p className="feature__text">{t(`why.${feature.key}Text`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
