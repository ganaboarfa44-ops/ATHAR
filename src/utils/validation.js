/**
 * Form validation for the demo auth forms.
 * Errors are translation keys (plus params) so they re-render in the active language.
 */
export const NAME_MIN = 2
export const NAME_MAX = 60
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/

export const isValidEmail = (value) => value.length <= 254 && EMAIL_PATTERN.test(value)

function validateEmail(email) {
  const value = email.trim()
  if (!value) return { key: 'auth.errors.emailRequired' }
  if (!isValidEmail(value)) return { key: 'auth.errors.emailInvalid' }
  return null
}

function validateName(name) {
  const trimmedName = name.trim()
  if (!trimmedName) return { key: 'auth.errors.nameRequired' }
  if (trimmedName.length < NAME_MIN) {
    return { key: 'auth.errors.nameShort', params: { count: NAME_MIN } }
  }
  if (trimmedName.length > NAME_MAX) {
    return { key: 'auth.errors.nameLong', params: { count: NAME_MAX } }
  }
  return null
}

export function validateProfile({ name, email }) {
  const errors = {}
  const nameError = validateName(name)
  if (nameError) errors.name = nameError

  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError

  return errors
}

export function validateRegister({ name, email, password, confirmPassword }) {
  const errors = {}
  const nameError = validateName(name)
  if (nameError) errors.name = nameError

  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError

  if (!password) errors.password = { key: 'auth.errors.passwordRequired' }
  else if (password.length < PASSWORD_MIN) errors.password = { key: 'auth.errors.passwordShort', params: { count: PASSWORD_MIN } }
  else if (password.length > PASSWORD_MAX) errors.password = { key: 'auth.errors.passwordLong', params: { count: PASSWORD_MAX } }

  if (!confirmPassword) errors.confirmPassword = { key: 'auth.errors.confirmRequired' }
  else if (password && confirmPassword !== password) errors.confirmPassword = { key: 'auth.errors.passwordMismatch' }

  return errors
}

export function validateLogin({ email, password }) {
  const errors = {}
  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError
  if (!password) errors.password = { key: 'auth.errors.loginPasswordRequired' }
  return errors
}
