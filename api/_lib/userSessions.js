import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const COOKIE_NAME = 'athar_user_session'
const SESSION_SECONDS = 7 * 24 * 60 * 60
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) return null
  return createHmac('sha256', secret).update('athar-member-session-v1').digest()
}

function signature(payload, secret) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

function secureCookie(req) {
  const forwardedProtocol = req.headers['x-forwarded-proto']
  return process.env.NODE_ENV === 'production' ||
    (typeof forwardedProtocol === 'string' && forwardedProtocol.split(',')[0].trim() === 'https')
}

function cookieValue(req) {
  const cookie = req.headers.cookie
  if (typeof cookie !== 'string') return ''
  const entry = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))
  return entry ? entry.slice(COOKIE_NAME.length + 1) : ''
}

export function isUserSessionConfigured() {
  return sessionSecret() !== null
}

export function createUserSessionCookie(req, userId) {
  const secret = sessionSecret()
  if (!secret || !UUID_PATTERN.test(userId)) return null
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  const payload = `${userId}.${expires}.${randomBytes(18).toString('base64url')}`
  const token = `${payload}.${signature(payload, secret)}`
  const secure = secureCookie(req) ? '; Secure' : ''
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}${secure}`
}

export function clearUserSessionCookie(req) {
  const secure = secureCookie(req) ? '; Secure' : ''
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`
}

export function getUserSessionId(req) {
  const secret = sessionSecret()
  const token = cookieValue(req)
  if (!secret || !token) return null

  const parts = token.split('.')
  if (parts.length !== 4) return null
  const [userId, expiresValue, nonce, suppliedSignature] = parts
  if (!UUID_PATTERN.test(userId) || !nonce || !suppliedSignature) return null

  const payload = `${userId}.${expiresValue}.${nonce}`
  const expectedSignature = Buffer.from(signature(payload, secret))
  const receivedSignature = Buffer.from(suppliedSignature)
  if (
    expectedSignature.length !== receivedSignature.length ||
    !timingSafeEqual(expectedSignature, receivedSignature)
  ) return null

  const expires = Number(expiresValue)
  return Number.isSafeInteger(expires) && expires > Math.floor(Date.now() / 1000)
    ? userId
    : null
}
