import { getUserPool } from '../_lib/db.js'
import { hasSameOrigin, readJsonBody, sendJson } from '../_lib/http.js'
import { scheduleEmail, sendWelcomeEmail } from '../_lib/email.js'
import { normalizeAccountDetails } from '../_lib/accountValidation.js'
import { hashPassword } from '../_lib/passwords.js'
import { createUserSessionCookie, isUserSessionConfigured } from '../_lib/userSessions.js'

function validPayload(body) {
  const accountDetails = normalizeAccountDetails(body)
  if (
    !accountDetails ||
    typeof body.password !== 'string' ||
    body.password.length < 8 ||
    body.password.length > 128
  ) return null

  return { ...accountDetails, password: body.password }
}

function storageFailure(error, res) {
  console.error('Account registration failed', error.code ?? error.name)
  const unavailable = error.code === 'DATABASE_NOT_CONFIGURED'
  return sendJson(res, unavailable ? 503 : 500, {
    error: unavailable ? 'DATABASE_NOT_CONFIGURED' : 'STORAGE_FAILED',
  })
}

export function createRegisterHandler({
  getPool: getPoolImpl = getUserPool,
  hashPassword: hashPasswordImpl = hashPassword,
  createCookie = createUserSessionCookie,
  isConfigured = isUserSessionConfigured,
  sendEmail: sendEmailImpl = sendWelcomeEmail,
  schedule: scheduleImpl = scheduleEmail,
} = {}) {
  return async function registerHandler(req, res) {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'POST' })
    }
    if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })
    if (!isConfigured()) return sendJson(res, 503, { error: 'AUTH_NOT_CONFIGURED' })

    let body
    try {
      body = await readJsonBody(req, 2_000)
    } catch (error) {
      return sendJson(res, error.status ?? 400, { error: 'INVALID_REQUEST' })
    }
    const input = validPayload(body)
    if (!input) return sendJson(res, 400, { error: 'INVALID_INPUT' })

    try {
      const passwordHash = await hashPasswordImpl(input.password)
      const pool = await getPoolImpl()
      const result = await pool.query(
        `INSERT INTO athar_users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, created_at`,
        [input.name, input.email, passwordHash],
      )
      const user = result.rows[0]
      const cookie = createCookie(req, user.id)
      if (!cookie) return sendJson(res, 503, { error: 'AUTH_NOT_CONFIGURED' })
      try {
        scheduleImpl(
          () => sendEmailImpl({ to: user.email, name: user.name }),
          'welcome',
        )
      } catch (emailError) {
        console.error('Could not schedule welcome email', emailError.code ?? emailError.name)
      }
      return sendJson(res, 201, { user }, { 'Set-Cookie': cookie })
    } catch (error) {
      if (error.code === '23505') return sendJson(res, 409, { error: 'EMAIL_TAKEN' })
      return storageFailure(error, res)
    }
  }
}

export default createRegisterHandler()
