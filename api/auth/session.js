import { getUserPool } from '../_lib/db.js'
import { getUserSessionId } from '../_lib/userSessions.js'
import { sendJson } from '../_lib/http.js'

export function createSessionHandler({ getPool: getPoolImpl = getUserPool, getSessionId = getUserSessionId } = {}) {
  return async function sessionHandler(req, res) {
    if (req.method !== 'GET') {
      return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET' })
    }
    const userId = getSessionId(req)
    if (!userId) return sendJson(res, 200, { authenticated: false })

    try {
      const pool = await getPoolImpl()
      const result = await pool.query(
        `SELECT id, name, email, created_at
         FROM athar_users
         WHERE id = $1
         LIMIT 1`,
        [userId],
      )
      return result.rows[0]
        ? sendJson(res, 200, { authenticated: true, user: result.rows[0] })
        : sendJson(res, 200, { authenticated: false })
    } catch (error) {
      console.error('Account session lookup failed', error.code ?? error.name)
      const unavailable = error.code === 'DATABASE_NOT_CONFIGURED'
      return sendJson(res, unavailable ? 503 : 500, {
        error: unavailable ? 'DATABASE_NOT_CONFIGURED' : 'STORAGE_FAILED',
      })
    }
  }
}

export default createSessionHandler()
