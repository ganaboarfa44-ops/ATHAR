import { useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import AuthLayout, { AlreadyLoggedIn, RedirectReason } from '../components/AuthLayout.jsx'
import FormField from '../components/FormField.jsx'
import Icon from '../components/Icon.jsx'
import { LOGIN_PATH, MY_INITIATIVES_PATH, withRedirect } from '../data/navigation.js'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useNotice } from '../notice/useNotice.js'
import Link from '../router/Link.jsx'
import { useRouter } from '../router/useRouter.js'
import { readRedirect } from '../utils/redirect.js'
import { PASSWORD_MIN, validateRegister } from '../utils/validation.js'
import './AuthPages.css'

const FIELD_ORDER = ['name', 'email', 'password', 'confirmPassword']
const EMPTY = { name: '', email: '', password: '', confirmPassword: '' }
const EMAIL_TAKEN = 'auth.errors.emailTaken'

export default function RegisterPage() {
  const { t } = useLanguage()
  const { user, register } = useAuth()
  const notify = useNotice()
  const { location, navigate } = useRouter()
  usePageTitle(t('auth.register.title'))

  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState(null)
  const nameRef = useRef(null)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const confirmRef = useRef(null)
  const refs = { name: nameRef, email: emailRef, password: passwordRef, confirmPassword: confirmRef }

  const target = readRedirect(location.search, MY_INITIATIVES_PATH)
  const hasRedirect = readRedirect(location.search, null) !== null

  const update = (field) => (value) => {
    const next = { ...values, [field]: value }
    setValues(next)
    setFormError(null)
    if (submitted) {
      const nextErrors = validateRegister(next)
      // Keep the "email already registered" message until the email changes.
      if (field !== 'email' && errors.email?.key === EMAIL_TAKEN && !nextErrors.email) {
        nextErrors.email = errors.email
      }
      setErrors(nextErrors)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (busy) return
    setSubmitted(true)
    const nextErrors = validateRegister(values)
    setErrors(nextErrors)
    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field])
    if (firstInvalid) {
      refs[firstInvalid].current?.focus()
      return
    }

    setBusy(true)
    try {
      const result = await register(values)
      if (result.ok) {
        notify('notices.registerSuccess', { tone: 'success', params: { name: result.user.name } })
        navigate(target, { replace: true })
        return
      }
      if (result.error === 'emailTaken') {
        setErrors({ email: { key: EMAIL_TAKEN } })
        emailRef.current?.focus()
      } else {
        setFormError('generic')
      }
    } catch {
      setFormError('generic')
    }
    setBusy(false)
  }

  if (user && !busy) {
    return (
      <AuthLayout
        titleId="register-title"
        eyebrow={t('auth.register.eyebrow')}
        title={t('auth.alreadyTitle')}
        description={t('auth.alreadyText', { name: user.name })}
      >
        <AlreadyLoggedIn target={target} />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      titleId="register-title"
      eyebrow={t('auth.register.eyebrow')}
      title={t('auth.register.title')}
      description={t('auth.register.description')}
      notice={<RedirectReason search={location.search} />}
    >
      <form className="auth__form" onSubmit={handleSubmit} noValidate aria-busy={busy}>
        {formError && (
          <div className="auth__alert" role="alert">
            <Icon name="alert" size={18} />
            <p>{t(`auth.errors.${formError}`)}</p>
          </div>
        )}

        <p className="auth__required">{t('auth.allRequired')}</p>

        <FormField
          id="register-name"
          label={t('auth.fields.name')}
          icon="user"
          value={values.name}
          onChange={update('name')}
          error={errors.name}
          inputRef={nameRef}
          autoComplete="name"
          placeholder={t('auth.placeholders.name')}
        />
        <FormField
          id="register-email"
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
          id="register-password"
          type="password"
          label={t('auth.fields.password')}
          icon="lock"
          value={values.password}
          onChange={update('password')}
          error={errors.password}
          hint={t('auth.passwordHint', { count: PASSWORD_MIN })}
          inputRef={passwordRef}
          autoComplete="new-password"
        />
        <FormField
          id="register-confirm"
          type="password"
          label={t('auth.fields.confirmPassword')}
          icon="lock"
          value={values.confirmPassword}
          onChange={update('confirmPassword')}
          error={errors.confirmPassword}
          inputRef={confirmRef}
          autoComplete="new-password"
        />

        <button type="submit" className="btn btn--primary btn--lg auth__submit" disabled={busy}>
          {busy ? t('auth.register.submitting') : t('auth.register.submit')}
        </button>
      </form>

      <p className="auth__switch">
        {t('auth.register.haveAccount')}{' '}
        <Link to={withRedirect(LOGIN_PATH, hasRedirect ? target : null)}>{t('auth.register.loginLink')}</Link>
      </p>
    </AuthLayout>
  )
}
