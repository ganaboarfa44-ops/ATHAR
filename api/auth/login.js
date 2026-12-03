import { getUserPool } from '../_lib/db.js'
import { hasSameOrigin, readJsonBody, sendJson } from '../_lib/http.js'
import { verifyPassword } from '../_lib/passwords.js'
import { createUserSessionCookie, isUserSessionConfigured } from '../_lib/userSessions.js'

function storageFailure(error, res) {
  console.error('Account login failed', error.code ?? error.name)
  const unavailable = error.code === 'DATABASE_NOT_CONFIGURED'
  return sendJson(res, unavailable ? 503 : 500, {
    error: unavailable ? 'DATABASE_NOT_CONFIGURED' : 'STORAGE_FAILED',
  })
}

export function createLoginHandler({
  getPool: getPoolImpl = getUserPool,
  verifyPassword: verifyPasswordImpl = verifyPassword,
  createCookie = createUserSessionCookie,
  isConfigured = isUserSessionConfigured,
} = {}) {
  return async function loginHandler(req, res) {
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
    if (
      !body ||
      typeof body.email !== 'string' ||
      body.email.length > 254 ||
      typeof body.password !== 'string' ||
      body.password.length > 128
    ) return sendJson(res, 400, { error: 'INVALID_CREDENTIALS' })

    try {
      const pool = await getPoolImpl()
      const result = await pool.query(
        `SELECT id, name, email, password_hash, created_at
         FROM athar_users
         WHERE email = $1
         LIMIT 1`,
        [body.email.trim().toLowerCase()],
      )
      const user = result.rows[0]
      if (!user || !(await verifyPasswordImpl(body.password, user.password_hash))) {
        return sendJson(res, 401, { error: 'INVALID_CREDENTIALS' })
      }

      const cookie = createCookie(req, user.id)
      if (!cookie) return sendJson(res, 503, { error: 'AUTH_NOT_CONFIGURED' })
      const publicUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        created_at: user.created_at,
      }
      return sendJson(res, 200, { user: publicUser }, { 'Set-Cookie': cookie })
    } catch (error) {
      return storageFailure(error, res)
    }
  }
}

export default createLoginHandler()
