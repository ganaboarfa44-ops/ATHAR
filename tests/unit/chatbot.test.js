import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import chatHandler, { createChatHandler } from '../../api/chat.js'
import adminLoginHandler from '../../api/admin/login.js'
import adminResponsesHandler from '../../api/admin/responses.js'
import adminSessionHandler from '../../api/admin/session.js'
import { findSavedReply, normalizeText } from '../../api/_lib/responses.js'

const environmentKeys = ['ADMIN_USERNAME', 'ADMIN_PASSWORD', 'ADMIN_SESSION_SECRET', 'DATABASE_URL', 'GROQ_API_KEY']
const originalEnvironment = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]))

afterEach(() => {
  for (const key of environmentKeys) {
    if (originalEnvironment[key] === undefined) delete process.env[key]
    else process.env[key] = originalEnvironment[key]
  }
})

function responseRecorder() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value
    },
    end(value) {
      this.body = JSON.parse(value)
    },
  }
}

describe('saved chatbot responses', () => {
  test('normalizes Arabic variants and diacritics', () => {
    assert.equal(normalizeText('إِنضمّ إلى المبادرة'), 'انضم الي المبادره')
  })

  test('matches a saved question or whole keyword phrase and ignores disabled entries', () => {
    const rows = [
      {
        id: 'disabled',
        language: 'ar',
        enabled: false,
        question: 'كيف انضم',
        keywords: ['انضمام'],
        normalized_question: 'كيف انضم',
        normalized_keywords: ['انضمام'],
        answer: 'disabled',
      },
      {
        id: 'saved',
        language: 'ar',
        enabled: true,
        question: 'كيف انضم',
        keywords: ['انضمام'],
        normalized_question: 'كيف انضم',
        normalized_keywords: ['إنضمام'],
        answer: 'افتح صفحة المبادرة ثم سجل الدخول.',
      },
    ]
    assert.equal(findSavedReply('كَيْف أَنضَم؟', rows, 'ar').id, 'saved')
    assert.equal(findSavedReply('أريد معرفة خطوات الانضمام', rows, 'ar').id, 'saved')
    assert.equal(findSavedReply('المنضمين', rows, 'ar'), null)
  })

  test('rejects invalid conversation payloads before attempting database access', async () => {
    delete process.env.DATABASE_URL
    const res = responseRecorder()
    await chatHandler({ method: 'POST', body: { messages: [] } }, res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'INVALID_MESSAGES')
  })

  test('returns an exact saved answer without calling Groq', async () => {
    let providerCalled = false
    const handler = createChatHandler({
      loadResponses: async () => [{
        enabled: true,
        language: 'en',
        question: 'How do I join?',
        normalized_question: 'how do i join',
        keywords: ['volunteer'],
        normalized_keywords: ['volunteer'],
        answer: 'Open the initiative page and sign in.',
      }],
      fetchGroq: async () => {
        providerCalled = true
        throw new Error('Groq must not be called for a saved match')
      },
    })
    const res = responseRecorder()
    await handler({
      method: 'POST',
      body: { language: 'en', messages: [{ role: 'user', content: 'How do I join?' }] },
    }, res)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { text: 'Open the initiative page and sign in.', source: 'saved' })
    assert.equal(providerCalled, false)
  })

  test('passes saved answers as context to Groq when no direct match exists', async () => {
    process.env.GROQ_API_KEY = 'test-key'
    let requestBody
    const handler = createChatHandler({
      loadResponses: async () => [{
        enabled: true,
        language: 'en',
        question: 'What is ATHAR?',
        normalized_question: 'what is athar',
        normalized_keywords: ['platform'],
        keywords: ['platform'],
        answer: 'ATHAR connects volunteers to causes.',
      }],
      fetchGroq: async (url, options) => {
        assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions')
        assert.equal(options.headers.Authorization, 'Bearer test-key')
        requestBody = JSON.parse(options.body)
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'ATHAR is a volunteering platform.' } }] }),
        }
      },
    })
    const res = responseRecorder()
    await handler({
      method: 'POST',
      body: { language: 'en', messages: [{ role: 'user', content: 'Tell me more' }] },
    }, res)

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.source, 'groq')
    assert.equal(requestBody.model, 'openai/gpt-oss-20b')
    assert.match(requestBody.messages[0].content, /Initiative registrations are stored server-side/)
    assert.match(requestBody.messages[0].content, /six-member team as part of the Digital Egypt Pioneers Initiative/)
    assert.match(requestBody.messages[0].content, /ATHAR connects volunteers to causes/)
  })
})

describe('chat API setup errors', () => {
  test('reports a missing saved-response database instead of silently skipping saved answers', async () => {
    delete process.env.DATABASE_URL
    const res = responseRecorder()
    const loggedErrors = []
    const originalConsoleError = console.error
    console.error = (...args) => loggedErrors.push(args)
    try {
      await chatHandler({
        method: 'POST',
        body: { language: 'en', messages: [{ role: 'user', content: 'hello' }] },
      }, res)
    } finally {
      console.error = originalConsoleError
    }

    assert.equal(res.statusCode, 503)
    assert.deepEqual(res.body, { error: 'FAQ_STORE_UNAVAILABLE' })
    assert.deepEqual(loggedErrors[0][1], {
      code: 'DATABASE_NOT_CONFIGURED',
      message: 'Database is not configured',
    })
  })
})

describe('admin authentication', () => {
  test('sets an HttpOnly, SameSite, Secure cookie and validates its signed session', async () => {
    process.env.ADMIN_USERNAME = 'athar-admin'
    process.env.ADMIN_PASSWORD = 'a-long-test-admin-password'
    process.env.ADMIN_SESSION_SECRET = 'test-session-secret-with-more-than-32-bytes'
    const req = {
      method: 'POST',
      headers: {
        origin: 'https://athar.test',
        host: 'athar.test',
        'x-forwarded-proto': 'https',
      },
      body: { username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD },
    }
    const loginResponse = responseRecorder()
    await adminLoginHandler(req, loginResponse)

    assert.equal(loginResponse.statusCode, 200)
    assert.match(loginResponse.headers['Set-Cookie'], /HttpOnly/)
    assert.match(loginResponse.headers['Set-Cookie'], /SameSite=Strict/)
    assert.match(loginResponse.headers['Set-Cookie'], /Secure/)

    const sessionResponse = responseRecorder()
    adminSessionHandler({
      method: 'GET',
      headers: { cookie: loginResponse.headers['Set-Cookie'].split(';')[0] },
    }, sessionResponse)
    assert.deepEqual(sessionResponse.body, { authenticated: true })

    const tamperedResponse = responseRecorder()
    const [cookieName, cookieValue] = loginResponse.headers['Set-Cookie'].split(';')[0].split('=')
    adminSessionHandler({
      method: 'GET',
      headers: { cookie: `${cookieName}=${cookieValue.slice(0, -1)}x` },
    }, tamperedResponse)
    assert.deepEqual(tamperedResponse.body, { authenticated: false })
  })

  test('rejects a wrong password and cross-origin login', async () => {
    process.env.ADMIN_USERNAME = 'athar-admin'
    process.env.ADMIN_PASSWORD = 'a-long-test-admin-password'
    process.env.ADMIN_SESSION_SECRET = 'test-session-secret-with-more-than-32-bytes'
    const base = {
      method: 'POST',
      headers: { origin: 'https://attacker.test', host: 'athar.test' },
      body: { username: process.env.ADMIN_USERNAME, password: 'a-different-long-password' },
    }
    const crossOrigin = responseRecorder()
    await adminLoginHandler(base, crossOrigin)
    assert.equal(crossOrigin.statusCode, 403)

    const wrongPassword = responseRecorder()
    await adminLoginHandler({
      ...base,
      headers: { origin: 'https://athar.test', host: 'athar.test' },
    }, wrongPassword)
    assert.equal(wrongPassword.statusCode, 401)
  })

  test('rejects a wrong username even when the password is correct', async () => {
    process.env.ADMIN_USERNAME = 'athar-admin'
    process.env.ADMIN_PASSWORD = 'a-long-test-admin-password'
    process.env.ADMIN_SESSION_SECRET = 'test-session-secret-with-more-than-32-bytes'
    const res = responseRecorder()
    await adminLoginHandler({
      method: 'POST',
      headers: { origin: 'https://athar.test', host: 'athar.test' },
      body: { username: 'other-admin', password: process.env.ADMIN_PASSWORD },
    }, res)
    assert.equal(res.statusCode, 401)
  })

  test('does not expose response administration without a valid session', async () => {
    const res = responseRecorder()
    await adminResponsesHandler({ method: 'GET', headers: {} }, res)
    assert.equal(res.statusCode, 401)
  })

  test('accepts a valid session but reports missing database configuration', async () => {
    process.env.ADMIN_USERNAME = 'athar-admin'
    process.env.ADMIN_PASSWORD = 'a-long-test-admin-password'
    process.env.ADMIN_SESSION_SECRET = 'test-session-secret-with-more-than-32-bytes'
    delete process.env.DATABASE_URL
    const loginResponse = responseRecorder()
    await adminLoginHandler({
      method: 'POST',
      headers: { origin: 'http://localhost:5173', host: 'localhost:5173' },
      body: { username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD },
    }, loginResponse)

    const res = responseRecorder()
    await adminResponsesHandler({
      method: 'GET',
      headers: { cookie: loginResponse.headers['Set-Cookie'].split(';')[0] },
    }, res)
    assert.equal(res.statusCode, 503)
    assert.equal(res.body.error, 'DATABASE_NOT_CONFIGURED')
  })
})
