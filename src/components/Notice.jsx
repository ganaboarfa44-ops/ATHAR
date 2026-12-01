import { useEffect } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'

const AUTO_HIDE_MS = 6000
const TONE_ICONS = { info: 'info', success: 'check', error: 'alert' }

/**
 * Small polite toast message, announced by screen readers.
 * `notice` = { id, key, tone: 'info' | 'success' | 'error', params }.
 * Params may be bilingual ({ en, ar }) and are resolved in the active language.
 */
export default function Notice({ notice, onClose }) {
  const { t, pick } = useLanguage()
  const id = notice?.id

  useEffect(() => {
    if (!id) return undefined
    const timer = window.setTimeout(onClose, AUTO_HIDE_MS)
    return () => window.clearTimeout(timer)
  }, [id, onClose])

  const params = notice?.params
    ? Object.fromEntries(Object.entries(notice.params).map(([name, value]) => [name, pick(value)]))
    : undefined

  return (
    <div className="notice-region" role="status" aria-live="polite">
      {notice && (
        <div key={notice.id} className={`notice notice--${notice.tone}`}>
          <Icon name={TONE_ICONS[notice.tone] ?? 'info'} size={18} />
          <p>{t(notice.key, params)}</p>
          <button type="button" className="notice__close" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
