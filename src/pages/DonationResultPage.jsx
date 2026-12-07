import { useEffect, useState } from 'react'
import Link from '../router/Link.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useRouter } from '../router/useRouter.js'
import './DonatePage.css'

export default function DonationResultPage() {
  const { t } = useLanguage()
  const { location } = useRouter()
  const [status, setStatus] = useState('checking')
  usePageTitle(t('donation.resultTitle'))

  useEffect(() => {
    let active = true
    async function verifyResult() {
      setStatus('checking')
      try {
        const response = await fetch(`/api/paymob/verify${location.search}`, {
          credentials: 'same-origin',
        })
        const result = await response.json()
        if (!response.ok || !result.verified) throw new Error('PAYMENT_NOT_VERIFIED')
        if (active) setStatus(result.success ? 'success' : 'failure')
      } catch {
        if (active) setStatus('unverified')
      }
    }
    verifyResult()
    return () => { active = false }
  }, [location.search])

  const message = {
    success: ['successTitle', 'successText'],
    failure: ['failureTitle', 'failureText'],
    unverified: ['unverifiedTitle', 'unverifiedText'],
  }[status]

  return (
    <section className="donation-page">
      <div className="container donation-page__content">
        <div className="donation-card donation-result" aria-live="polite">
          {status === 'checking' ? (
            <p role="status">{t('donation.verifying')}</p>
          ) : (
            <>
              <h1 className="donation-result__title">{t(`donation.${message[0]}`)}</h1>
              <p>{t(`donation.${message[1]}`)}</p>
              <div className="donation-result__actions">
                <Link to="/donate" className="btn btn--primary">{t('donation.backToDonate')}</Link>
                <Link to="/" className="btn btn--outline">{t('donation.backHome')}</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
