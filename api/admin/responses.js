import { hasAdminSession } from '../_lib/adminAuth.js'
import { deleteResponse, listResponses, saveResponse } from '../_lib/responses.js'
import { hasSameOrigin, readJsonBody, sendJson } from '../_lib/http.js'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function validateResponse(body) {
  if (
    !body ||
    typeof body.question !== 'string' ||
    !body.question.trim() ||
    body.question.length > 250 ||
    typeof body.answer !== 'string' ||
    !body.answer.trim() ||
    body.answer.length > 3_000 ||
    !Array.isArray(body.keywords) ||
    body.keywords.length > 20 ||
    !body.keywords.every((keyword) => typeof keyword === 'string' && keyword.trim() && keyword.length <= 80) ||
    !['en', 'ar'].includes(body.language) ||
    typeof body.enabled !== 'boolean'
  ) return false
  return true
}

function databaseFailure(error, res) {
  if (error.code === '23505') {
    return sendJson(res, 409, { error: 'DUPLICATE_QUESTION' })
  }
  console.error('Admin response storage request failed', error.code ?? error.name)
  const status = error.code === 'DATABASE_NOT_CONFIGURED' ? 503 : 500
  return sendJson(res, status, {
    error: status === 503 ? 'DATABASE_NOT_CONFIGURED' : 'STORAGE_FAILED',
  })
}

export default async function adminResponsesHandler(req, res) {
  if (!hasAdminSession(req)) return sendJson(res, 401, { error: 'UNAUTHENTICATED' })

  if (req.method === 'GET') {
    try {
      return sendJson(res, 200, { responses: await listResponses() })
    } catch (error) {
      return databaseFailure(error, res)
    }
  }

  if (!['POST', 'PUT', 'DELETE'].includes(req.method)) {
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET, POST, PUT, DELETE' })
  }
  if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })

  let body
  try {
    body = await readJsonBody(req, 8_000)
  } catch (error) {
    return sendJson(res, error.status ?? 400, { error: 'INVALID_REQUEST' })
  }

  if (req.method === 'DELETE') {
    if (!body || typeof body.id !== 'string' || !UUID_PATTERN.test(body.id)) {
      return sendJson(res, 400, { error: 'INVALID_ID' })
    }
    try {
      const deleted = await deleteResponse(body.id)
      return deleted
        ? sendJson(res, 200, { deleted: true })
        : sendJson(res, 404, { error: 'NOT_FOUND' })
    } catch (error) {
      return databaseFailure(error, res)
    }
  }

  if (!validateResponse(body) || (req.method === 'PUT' && (typeof body.id !== 'string' || !UUID_PATTERN.test(body.id)))) {
    return sendJson(res, 400, { error: 'INVALID_RESPONSE' })
  }

  try {
    const response = await saveResponse({
      id: body.id,
      question: body.question.trim(),
      keywords: [...new Set(body.keywords.map((keyword) => keyword.trim()).filter(Boolean))],
      answer: body.answer.trim(),
      language: body.language,
      enabled: body.enabled,
    })
    return response
      ? sendJson(res, req.method === 'POST' ? 201 : 200, { response })
      : sendJson(res, 404, { error: 'NOT_FOUND' })
  } catch (error) {
    return databaseFailure(error, res)
  }
}
