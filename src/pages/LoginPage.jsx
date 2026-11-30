import { useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import AuthLayout, { AlreadyLoggedIn, RedirectReason } from '../components/AuthLayout.jsx'
import FormField from '../components/FormField.jsx'
import Icon from '../components/Icon.jsx'
import { MY_INITIATIVES_PATH, REGISTER_PATH, withRedirect } from '../data/navigation.js'
import { useFocusAfterRender } from '../hooks/useFocusAfterRender.js'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useNotice } from '../notice/useNotice.js'
import Link from '../router/Link.jsx'
import { useRouter } from '../router/useRouter.js'
import { readRedirect } from '../utils/redirect.js'
import { validateLogin } from '../utils/validation.js'
import './AuthPages.css'

const FIELD_ORDER = ['email', 'password']

export default function LoginPage() {
  const { t } = useLanguage()
  const { user, login } = useAuth()
  const notify = useNotice()
  const { location, navigate } = useRouter()
  // The heading already says "Log in to ATHAR"; the tab adds "| ATHAR" itself.
  usePageTitle(t('nav.login'))

  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const [alertRef, focusAlert] = useFocusAfterRender()
  const refs = { email: emailRef, password: passwordRef }

  // Where to go after logging in (validated: same-site paths only).
  const target = readRedirect(location.search, MY_INITIATIVES_PATH)
  const hasRedirect = readRedirect(location.search, null) !== null

  const update = (field) => (value) => {
    const next = { ...values, [field]: value }
    setValues(next)
    setFormError(null)
    if (submitted) setErrors(validateLogin(next))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (busy) return
    setSubmitted(true)
    const nextErrors = validateLogin(values)
    setErrors(nextErrors)
    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field])
    if (firstInvalid) {
      refs[firstInvalid].current?.focus()
      return
    }

    setBusy(true)
    let error = 'generic'
    try {
      const result = await login(values.email, values.password)
      if (result.ok) {
        notify('notices.loginSuccess', { tone: 'success', params: { name: result.user.name } })
        // Replace /login in history so "Back" does not reopen the form.
        navigate(target, { replace: true })
        return
      }
      error = result.error
    } catch {
      // Keep the generic error.
    }
    setBusy(false)
    setFormError(error)
    setValues((current) => ({ ...current, password: '' }))
    focusAlert()
  }

  if (user && !busy) {
    return (
      <AuthLayout
        titleId="login-title"
        eyebrow={t('auth.login.eyebrow')}
        title={t('auth.alreadyTitle')}
        description={t('auth.alreadyText', { name: user.name })}
      >
        <AlreadyLoggedIn target={target} />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      titleId="login-title"
      eyebrow={t('auth.login.eyebrow')}
      title={t('auth.login.title')}
      description={t('auth.login.description')}
      notice={<RedirectReason search={location.search} />}
    >
      <form className="auth__form" onSubmit={handleSubmit} noValidate aria-busy={busy}>
        {formError && (
          <div className="auth__alert" role="alert" tabIndex={-1} ref={alertRef}>
            <Icon name="alert" size={18} />
            <p>{t(`auth.errors.${formError}`)}</p>
          </div>
        )}

        <p className="auth__required">{t('auth.allRequired')}</p>

        <FormField
          id="login-email"
          type="email"
          label={t('auth.fields.email')}
          icon="mail"
          value={values.email}
          onChange={update('email')}
          error={errors.email}
          inputRef={emailRef}
          autoComplete="email"
          inputMode="email"
          placeholder={t('auth.placeholders.email')}
          spellCheck={false}
        />
        <FormField
          id="login-password"
          type="password"
          label={t('auth.fields.password')}
          icon="lock"
          value={values.password}
          onChange={update('password')}
          error={errors.password}
          inputRef={passwordRef}
          autoComplete="current-password"
        />

        <button type="submit" className="btn btn--primary btn--lg auth__submit" disabled={busy}>
          {busy ? t('auth.login.submitting') : t('auth.login.submit')}
        </button>
      </form>

      <p className="auth__switch">
        {t('auth.login.noAccount')}{' '}
        <Link to={withRedirect(REGISTER_PATH, hasRedirect ? target : null)}>{t('auth.login.registerLink')}</Link>
      </p>
    </AuthLayout>
  )
}
