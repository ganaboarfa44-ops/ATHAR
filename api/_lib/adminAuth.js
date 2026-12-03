import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const COOKIE_NAME = 'athar_admin_session'
const SESSION_SECONDS = 8 * 60 * 60

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET
  return typeof secret === 'string' && Buffer.byteLength(secret, 'utf8') >= 32 ? secret : null
}

function cookieValue(req) {
  const cookie = req.headers.cookie
  if (typeof cookie !== 'string') return ''
  const entry = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))
  return entry ? entry.slice(COOKIE_NAME.length + 1) : ''
}

function sign(payload, secret) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

function constantTimeTextEqual(left, right) {
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return timingSafeEqual(leftHash, rightHash)
}

function secureCookie(req) {
  const forwardedProtocol = req.headers['x-forwarded-proto']
  return process.env.NODE_ENV === 'production' ||
    (typeof forwardedProtocol === 'string' && forwardedProtocol.split(',')[0].trim() === 'https')
}

function adminCredentialsFingerprint() {
  const username = process.env.ADMIN_USERNAME
  const password = process.env.ADMIN_PASSWORD
  if (!username || !password) return null
  return createHash('sha256').update(`${username}\0${password}`).digest('base64url')
}

export function createAdminSessionCookie(req) {
  const secret = sessionSecret()
  const fingerprint = adminCredentialsFingerprint()
  if (!secret || !fingerprint) return null
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  const payload = `${expires}.${randomBytes(18).toString('base64url')}.${fingerprint}`
  const token = `${payload}.${sign(payload, secret)}`
  const secure = secureCookie(req) ? '; Secure' : ''
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}${secure}`
}

export function clearAdminSessionCookie(req) {
  const secure = secureCookie(req) ? '; Secure' : ''
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`
}

export function hasAdminSession(req) {
  const secret = sessionSecret()
  const token = cookieValue(req)
  if (!secret || !token) return false
  const separator = token.lastIndexOf('.')
  if (separator <= 0) return false
  const payload = token.slice(0, separator)
  const suppliedSignature = token.slice(separator + 1)
  const expectedSignature = sign(payload, secret)
  if (!constantTimeTextEqual(suppliedSignature, expectedSignature)) return false
  const [expiresValue, , fingerprint] = payload.split('.')
  const expectedFingerprint = adminCredentialsFingerprint()
  const expires = Number(expiresValue)
  return Boolean(expectedFingerprint) &&
    constantTimeTextEqual(fingerprint ?? '', expectedFingerprint) &&
    Number.isSafeInteger(expires) &&
    expires > Math.floor(Date.now() / 1000)
}

export function verifyAdminCredentials(username, password) {
  const configuredUsername = process.env.ADMIN_USERNAME
  const configuredPassword = process.env.ADMIN_PASSWORD
  if (
    typeof configuredUsername !== 'string' ||
    !configuredUsername.trim() ||
    configuredUsername.length > 120 ||
    typeof configuredPassword !== 'string' ||
    Buffer.byteLength(configuredPassword, 'utf8') < 16 ||
    typeof username !== 'string' ||
    username.length > 120 ||
    typeof password !== 'string'
  ) return false
  const usernameMatches = constantTimeTextEqual(username, configuredUsername)
  const passwordMatches = constantTimeTextEqual(password, configuredPassword)
  return usernameMatches && passwordMatches
}

export function isAdminAuthConfigured() {
  return Boolean(sessionSecret()) &&
    typeof process.env.ADMIN_USERNAME === 'string' &&
    process.env.ADMIN_USERNAME.trim().length > 0 &&
    process.env.ADMIN_USERNAME.length <= 120 &&
    typeof process.env.ADMIN_PASSWORD === 'string' &&
    Buffer.byteLength(process.env.ADMIN_PASSWORD, 'utf8') >= 16
}
