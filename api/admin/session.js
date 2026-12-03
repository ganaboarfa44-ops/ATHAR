import { hasAdminSession, isAdminAuthConfigured } from '../_lib/adminAuth.js'
import { sendJson } from '../_lib/http.js'

export default function adminSessionHandler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET' })
  }
  if (!isAdminAuthConfigured()) {
    return sendJson(res, 503, { error: 'ADMIN_NOT_CONFIGURED' })
  }
  return sendJson(res, 200, { authenticated: hasAdminSession(req) })
}
