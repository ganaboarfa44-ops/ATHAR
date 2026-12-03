import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const KEY_LENGTH = 64
const SCRYPT_OPTIONS = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

async function derive(password, salt) {
  return scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS)
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const derived = await derive(password, salt)
  return `scrypt$${salt.toString('base64url')}$${derived.toString('base64url')}`
}

export async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string') return false
  const [algorithm, saltValue, hashValue, extra] = storedHash.split('$')
  if (algorithm !== 'scrypt' || !saltValue || !hashValue || extra !== undefined) return false

  let salt
  let expected
  try {
    salt = Buffer.from(saltValue, 'base64url')
    expected = Buffer.from(hashValue, 'base64url')
  } catch {
    return false
  }
  if (salt.length !== 16 || expected.length !== KEY_LENGTH) return false

  const actual = await derive(password, salt)
  return timingSafeEqual(actual, expected)
}
