import { hasSameOrigin, sendJson } from '../_lib/http.js'
import { clearUserSessionCookie } from '../_lib/userSessions.js'

export default function logoutHandler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'POST' })
  }
  if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })
  return sendJson(res, 200, { authenticated: false }, { 'Set-Cookie': clearUserSessionCookie(req) })
}
