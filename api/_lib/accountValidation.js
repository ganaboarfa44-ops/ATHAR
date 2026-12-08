const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/

export function normalizeAccountDetails(body) {
  if (
    !body ||
    typeof body.name !== 'string' ||
    typeof body.email !== 'string'
  ) return null

  const name = body.name.trim().replace(/\s+/g, ' ')
  const email = body.email.trim().toLowerCase()
  if (
    name.length < 2 ||
    name.length > 60 ||
    email.length > 254 ||
    !EMAIL_PATTERN.test(email)
  ) return null

  return { name, email }
}
