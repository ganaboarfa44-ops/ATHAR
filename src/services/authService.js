async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => ({}))
  return { response, result }
}

export async function registerUser({ name, email, password }) {
  const { response, result } = await request('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
  })
  if (response.status === 409 && result.error === 'EMAIL_TAKEN') {
    return { ok: false, error: 'emailTaken' }
  }
  if (!response.ok) throw new Error(result.error || 'ACCOUNT_REGISTRATION_FAILED')
  return { ok: true, user: result.user }
}

export async function authenticate(email, password) {
  const { response, result } = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  })
  if (response.status === 401) return { ok: false, error: 'invalidCredentials' }
  if (!response.ok) throw new Error(result.error || 'ACCOUNT_LOGIN_FAILED')
  return { ok: true, user: result.user }
}

export async function updateUserProfile({ name, email }) {
  const { response, result } = await request('/api/auth/session', {
    method: 'PATCH',
    body: { name, email },
  })
  if (response.status === 409 && result.error === 'EMAIL_TAKEN') {
    return { ok: false, error: 'emailTaken' }
  }
  if (!response.ok) throw new Error(result.error || 'ACCOUNT_PROFILE_UPDATE_FAILED')
  return { ok: true, user: result.user }
}

export async function endSession() {
  const { response, result } = await request('/api/auth/logout', { method: 'POST', body: {} })
  if (!response.ok) throw new Error(result.error || 'ACCOUNT_LOGOUT_FAILED')
}

export async function getCurrentUser() {
  const { response, result } = await request('/api/auth/session')
  if (!response.ok) throw new Error(result.error || 'ACCOUNT_SESSION_FAILED')
  return result.authenticated ? result.user : null
}
