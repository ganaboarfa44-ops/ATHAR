export function sendJson(res, status, body, headers = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
  res.end(JSON.stringify(body))
}

export async function readJsonBody(req, maxBytes = 12_000) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body)
      } catch {
        const error = new Error('Invalid JSON body')
        error.status = 400
        throw error
      }
    }
    if (req.body && typeof req.body === 'object') return req.body
    const error = new Error('Invalid JSON body')
    error.status = 400
    throw error
  }

  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
      const error = new Error('Request body is too large')
      error.status = 413
      throw error
    }
  }
  try {
    return JSON.parse(raw)
  } catch {
    const error = new Error('Invalid JSON body')
    error.status = 400
    throw error
  }
}

export function hasSameOrigin(req) {
  const originHeader = req.headers.origin
  const requestHost = req.headers.host
  if (typeof originHeader !== 'string' || typeof requestHost !== 'string') return false
  try {
    const origin = new URL(originHeader)
    return ['http:', 'https:'].includes(origin.protocol) &&
      origin.host.toLowerCase() === requestHost.toLowerCase()
  } catch {
    return false
  }
}
