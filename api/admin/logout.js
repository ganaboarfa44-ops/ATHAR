import { clearAdminSessionCookie, hasAdminSession } from '../_lib/adminAuth.js'
import { hasSameOrigin, sendJson } from '../_lib/http.js'

export default function adminLogoutHandler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'POST' })
  }
  if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })
  if (!hasAdminSession(req)) return sendJson(res, 401, { error: 'UNAUTHENTICATED' })
  return sendJson(res, 200, { authenticated: false }, { 'Set-Cookie': clearAdminSessionCookie(req) })
}
