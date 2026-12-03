import {
  createAdminSessionCookie,
  isAdminAuthConfigured,
  verifyAdminCredentials,
} from '../_lib/adminAuth.js'
import { hasSameOrigin, readJsonBody, sendJson } from '../_lib/http.js'

export default async function adminLoginHandler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'POST' })
  }
  if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })
  if (!isAdminAuthConfigured()) return sendJson(res, 503, { error: 'ADMIN_NOT_CONFIGURED' })

  let body
  try {
    body = await readJsonBody(req, 2_000)
  } catch (error) {
    return sendJson(res, error.status ?? 400, { error: 'INVALID_REQUEST' })
  }
  if (
    !body ||
    typeof body.username !== 'string' ||
    body.username.length > 120 ||
    typeof body.password !== 'string' ||
    body.password.length > 256
  ) {
    return sendJson(res, 400, { error: 'INVALID_CREDENTIALS' })
  }
  if (!verifyAdminCredentials(body.username, body.password)) {
    return sendJson(res, 401, { error: 'INVALID_CREDENTIALS' })
  }

  const cookie = createAdminSessionCookie(req)
  if (!cookie) return sendJson(res, 503, { error: 'ADMIN_NOT_CONFIGURED' })
  return sendJson(res, 200, { authenticated: true }, { 'Set-Cookie': cookie })
}
