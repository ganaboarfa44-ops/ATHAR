const REGISTRATION_ERRORS = {
  ALREADY_JOINED: 'alreadyJoined',
  FULL: 'full',
  ENDED: 'ended',
  UNSCHEDULED: 'unscheduled',
  INITIATIVE_NOT_FOUND: 'notFound',
  NOT_AUTHENTICATED: 'notLoggedIn',
  NOT_JOINED: 'notJoined',
}

async function request(method, body) {
  const response = await fetch('/api/registrations', {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => ({}))
  return { response, result }
}

function throwApiError(result, fallback) {
  throw new Error(REGISTRATION_ERRORS[result.error] ?? result.error ?? fallback)
}

export async function getRegistrationState() {
  const { response, result } = await request('GET')
  if (!response.ok) throwApiError(result, 'REGISTRATIONS_LOAD_FAILED')
  if (
    !Array.isArray(result.registrations) ||
    !result.counts ||
    typeof result.counts !== 'object' ||
    Array.isArray(result.counts)
  ) {
    throw new Error('INVALID_REGISTRATIONS_RESPONSE')
  }
  return result
}

export async function addRegistration(initiativeId) {
  const { response, result } = await request('POST', { initiativeId })
  if (response.status === 401) return { ok: false, error: 'notLoggedIn' }
  if (response.status === 404 || response.status === 409) {
    return { ok: false, error: REGISTRATION_ERRORS[result.error] ?? 'joinFailed' }
  }
  if (!response.ok) throwApiError(result, 'REGISTRATION_FAILED')
  return { ok: true, registration: result.registration, counts: result.counts }
}

export async function removeRegistration(initiativeId) {
  const { response, result } = await request('DELETE', { initiativeId })
  if (response.status === 401) return { ok: false, error: 'notLoggedIn' }
  if (response.status === 404) {
    return { ok: false, error: REGISTRATION_ERRORS[result.error] ?? 'notJoined' }
  }
  if (!response.ok) throwApiError(result, 'REGISTRATION_CANCEL_FAILED')
  return { ok: true, counts: result.counts }
}
