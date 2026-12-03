import { useLanguage } from '../i18n/useLanguage.js'
import { useTheme } from '../theme/useTheme.js'
import Icon from './Icon.jsx'

export default function ThemeToggle({ className = '' }) {
  const { t } = useLanguage()
  const { isDark, toggleTheme } = useTheme()
  const label = isDark ? t('nav.switchToLightMode') : t('nav.switchToDarkMode')

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`.trim()}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      onClick={toggleTheme}
    >
      <Icon name={isDark ? 'sun' : 'moon'} size={19} />
    </button>
  )
}
