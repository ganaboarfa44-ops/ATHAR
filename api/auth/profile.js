import { getUserPool } from '../_lib/db.js'
import { normalizeAccountDetails } from '../_lib/accountValidation.js'
import { hasSameOrigin, readJsonBody, sendJson } from '../_lib/http.js'
import { getUserSessionId } from '../_lib/userSessions.js'

export function createProfileHandler({
  getPool: getPoolImpl = getUserPool,
  getSessionId = getUserSessionId,
} = {}) {
  return async function profileHandler(req, res) {
    if (req.method !== 'PATCH') {
      return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'PATCH' })
    }
    if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })

    const userId = getSessionId(req)
    if (!userId) return sendJson(res, 401, { error: 'NOT_AUTHENTICATED' })

    let body
    try {
      body = await readJsonBody(req, 2_000)
    } catch (error) {
      return sendJson(res, error.status ?? 400, { error: 'INVALID_REQUEST' })
    }
    const accountDetails = normalizeAccountDetails(body)
    if (!accountDetails) return sendJson(res, 400, { error: 'INVALID_INPUT' })

    try {
      const pool = await getPoolImpl()
      const result = await pool.query(
        `UPDATE athar_users
         SET name = $1, email = $2
         WHERE id = $3
         RETURNING id, name, email, created_at`,
        [accountDetails.name, accountDetails.email, userId],
      )
      const user = result.rows[0]
      return user
        ? sendJson(res, 200, { user })
        : sendJson(res, 401, { error: 'NOT_AUTHENTICATED' })
    } catch (error) {
      if (error.code === '23505') return sendJson(res, 409, { error: 'EMAIL_TAKEN' })
      console.error('Account profile update failed', error.code ?? error.name)
      const unavailable = error.code === 'DATABASE_NOT_CONFIGURED'
      return sendJson(res, unavailable ? 503 : 500, {
        error: unavailable ? 'DATABASE_NOT_CONFIGURED' : 'STORAGE_FAILED',
      })
    }
  }
}

export default createProfileHandler()
