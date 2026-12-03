/**
 * DEMO-ONLY password hashing.
 *
 * ⚠️ This is NOT secure authentication. Everything lives in the browser's
 * Local Storage, which any script or person with access to the device can
 * read or edit. Hashing here only avoids keeping the password as plain text;
 * it does not protect it. Never use a real password on this demo.
 *
 * Uses SHA-256 (Web Crypto) with a random per-user salt when available
 * (https and localhost). On insecure origins without Web Crypto it falls back
 * to a simple non-cryptographic hash so the demo still works.
 */

function randomHex(bytes = 16) {
  const values = new Uint8Array(bytes)
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(values)
  } else {
    for (let i = 0; i < bytes; i++) values[i] = Math.floor(Math.random() * 256)
  }
  return [...values].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const createId = () => randomHex(12)

/** 64-bit FNV-1a (two 32-bit halves). Fallback only — not cryptographic. */
function fnv1a(text) {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x811c9dc5) >>> 0
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}

async function digest(algorithm, salt, password) {
  const input = `${salt}:${password}`
  if (algorithm === 'sha256') {
    const data = new TextEncoder().encode(input)
    const buffer = await globalThis.crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  return fnv1a(input)
}

const hasSubtle = () => Boolean(globalThis.crypto?.subtle?.digest)

/** Returns "algorithm$salt$hash". */
export async function hashPassword(password) {
  const algorithm = hasSubtle() ? 'sha256' : 'fnv1a'
  const salt = randomHex(16)
  return `${algorithm}$${salt}$${await digest(algorithm, salt, password)}`
}

export async function verifyPassword(password, stored) {
  const [algorithm, salt, hash] = String(stored).split('$')
  if (!salt || !hash) return false
  if (algorithm === 'sha256' && !hasSubtle()) return false
  if (algorithm !== 'sha256' && algorithm !== 'fnv1a') return false
  return (await digest(algorithm, salt, password)) === hash
}
