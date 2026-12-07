import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import './DonatePage.css'

const EMPTY_DONOR = { name: '', email: '', phone: '' }

export default function DonatePage() {
  const { t } = useLanguage()
  usePageTitle(t('donation.pageTitle'))

  const [amount, setAmount] = useState('')
  const [donor, setDonor] = useState(EMPTY_DONOR)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function updateDonor(event) {
    const { name, value } = event.target
    setDonor((current) => ({ ...current, [name]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/paymob/checkout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, donor }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'PAYMENT_FAILED')

      const checkout = new URL(result.checkoutUrl)
      if (checkout.origin !== 'https://accept.paymob.com') {
        throw new Error('INVALID_CHECKOUT_URL')
      }
      window.location.assign(checkout.toString())
    } catch {
      setError(t('donation.checkoutError'))
      setBusy(false)
    }
  }

  return (
    <div className="donation-page">
      <PageHeader
        id="donation-title"
        eyebrow={t('donation.eyebrow')}
        title={t('donation.title')}
        description={t('donation.description')}
      />
      <section className="container donation-page__content" aria-labelledby="donation-title">
        <form className="donation-card" onSubmit={submit} aria-busy={busy}>
          <p className="donation-card__test-note" role="note">{t('donation.testNotice')}</p>

          <div className="form-field">
            <label className="form-field__label" htmlFor="donation-amount">{t('donation.amount')}</label>
            <input
              id="donation-amount"
              className="form-field__input"
              type="number"
              name="amount"
              min="1"
              step="0.01"
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-field__label" htmlFor="donation-name">{t('donation.name')}</label>
            <input
              id="donation-name"
              className="form-field__input"
              type="text"
              name="name"
              autoComplete="name"
              maxLength={120}
              value={donor.name}
              onChange={updateDonor}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-field__label" htmlFor="donation-email">{t('donation.email')}</label>
            <input
              id="donation-email"
              className="form-field__input"
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              value={donor.email}
              onChange={updateDonor}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-field__label" htmlFor="donation-phone">{t('donation.phone')}</label>
            <input
              id="donation-phone"
              className="form-field__input"
              type="tel"
              name="phone"
              autoComplete="tel"
              maxLength={24}
              value={donor.phone}
              onChange={updateDonor}
              required
            />
          </div>

          {error ? <p className="donation-card__error" role="alert">{error}</p> : null}
          <button type="submit" className="btn btn--primary btn--lg" disabled={busy}>
            {busy ? t('donation.processing') : t('donation.submit')}
          </button>
        </form>
      </section>
    </div>
  )
}
