import { useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import FormField from '../components/FormField.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useNotice } from '../notice/useNotice.js'
import { validateProfile } from '../utils/validation.js'
import './AccountPage.css'

const FIELD_ORDER = ['name', 'email']

export default function AccountPage() {
  const { t } = useLanguage()
  const { user, updateProfile } = useAuth()
  const notify = useNotice()
  usePageTitle(t('account.title'))

  const [values, setValues] = useState(() => ({
    name: user?.name ?? '',
    email: user?.email ?? '',
  }))
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState(false)
  const nameRef = useRef(null)
  const emailRef = useRef(null)
  const refs = { name: nameRef, email: emailRef }

  if (!user) return null

  const update = (field) => (value) => {
    const next = { ...values, [field]: value }
    setValues(next)
    setFormError(false)
    if (submitted) setErrors(validateProfile(next))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (busy) return

    setSubmitted(true)
    const nextErrors = validateProfile(values)
    setErrors(nextErrors)
    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field])
    if (firstInvalid) {
      refs[firstInvalid].current?.focus()
      return
    }

    setBusy(true)
    try {
      const result = await updateProfile(values)
      if (result.ok) {
        setValues({ name: result.user.name, email: result.user.email })
        setErrors({})
        setSubmitted(false)
        notify('notices.profileUpdated', { tone: 'success' })
      } else if (result.error === 'emailTaken') {
        setErrors({ email: { key: 'account.errors.emailTaken' } })
        emailRef.current?.focus()
      } else {
        setFormError(true)
      }
    } catch (error) {
      console.error('Could not update account details', error.code ?? error.message)
      setFormError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        id="account-title"
        eyebrow={t('account.eyebrow')}
        title={t('account.title')}
        description={t('account.description')}
      />

      <section className="account-page" aria-labelledby="account-title">
        <div className="container">
          <article className="account-card">
            <header className="account-card__profile">
              <span className="account-card__avatar" aria-hidden="true">
                <Icon name="user" size={28} />
              </span>
              <div className="account-card__identity">
                <p className="account-card__label">{t('account.profileLabel')}</p>
                <h2>{user.name}</h2>
                <p>{user.email}</p>
              </div>
            </header>

            <div className="account-card__divider" />

            <div className="account-card__section-heading">
              <h3>{t('account.sectionTitle')}</h3>
              <p>{t('account.sectionDescription')}</p>
            </div>

            <form className="account-card__form" onSubmit={handleSubmit} noValidate aria-busy={busy}>
              {formError && (
                <div className="account-card__error" role="alert">
                  <Icon name="alert" size={18} />
                  <p>{t('account.errors.saveFailed')}</p>
                </div>
              )}

              <FormField
                id="account-name"
                label={t('account.fields.name')}
                icon="user"
                value={values.name}
                onChange={update('name')}
                error={errors.name}
                inputRef={nameRef}
                autoComplete="name"
              />
              <FormField
                id="account-email"
                type="email"
                label={t('account.fields.email')}
                icon="mail"
                value={values.email}
                onChange={update('email')}
                error={errors.email}
                hint={t('account.emailHint')}
                inputRef={emailRef}
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
              />

              <div className="account-card__actions">
                <button type="submit" className="btn btn--primary btn--lg" disabled={busy}>
                  {busy ? t('account.saving') : t('account.save')}
                </button>
              </div>
            </form>
          </article>
        </div>
      </section>
    </>
  )
}
