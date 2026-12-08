import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { createLoginHandler } from '../../api/auth/login.js'
import { createProfileHandler } from '../../api/auth/profile.js'
import { createRegisterHandler } from '../../api/auth/register.js'
import { createSessionHandler } from '../../api/auth/session.js'
import { scheduleEmail } from '../../api/_lib/email.js'
import { hashPassword, verifyPassword } from '../../api/_lib/passwords.js'
import {
  createUserSessionCookie,
  getUserSessionId,
} from '../../api/_lib/userSessions.js'

const originalAdminSecret = process.env.ADMIN_SESSION_SECRET

afterEach(() => {
  if (originalAdminSecret === undefined) delete process.env.ADMIN_SESSION_SECRET
  else process.env.ADMIN_SESSION_SECRET = originalAdminSecret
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

function sameOriginRequest(method, body) {
  return {
    method,
    headers: { origin: 'http://localhost:5173', host: 'localhost:5173' },
    body,
  }
}

describe('volunteer account API', () => {
  test('registers normalized account data with only a password hash in SQL', async () => {
    let query
    let scheduledEmail
    const sentEmails = []
    const handler = createRegisterHandler({
      getPool: async () => ({
        query: async (...args) => {
          query = args
          return {
            rows: [{
              id: '550e8400-e29b-41d4-a716-446655440000',
              name: 'Jane Doe',
              email: 'jane@example.com',
              created_at: '2026-12-03T00:00:00.000Z',
            }],
          }
        },
      }),
      hashPassword: async () => 'scrypt$test-salt$test-hash',
      createCookie: () => 'athar_user_session=test; HttpOnly',
      isConfigured: () => true,
      schedule: (task, label) => { scheduledEmail = { task, label } },
      sendEmail: async (message) => { sentEmails.push(message) },
    })
    const res = responseRecorder()
    await handler(sameOriginRequest('POST', {
      name: '  Jane   Doe ',
      email: ' JANE@Example.com ',
      password: 'a-private-password',
    }), res)

    assert.equal(res.statusCode, 201)
    assert.equal(query[1][0], 'Jane Doe')
    assert.equal(query[1][1], 'jane@example.com')
    assert.equal(query[1][2], 'scrypt$test-salt$test-hash')
    assert.doesNotMatch(JSON.stringify(query), /a-private-password/)
    assert.deepEqual(res.body.user, {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Jane Doe',
      email: 'jane@example.com',
      created_at: '2026-12-03T00:00:00.000Z',
    })
    assert.match(res.headers['Set-Cookie'], /HttpOnly/)
    assert.equal(scheduledEmail.label, 'welcome')
    assert.deepEqual(sentEmails, [])
    await scheduledEmail.task()
    assert.deepEqual(sentEmails, [{ to: 'jane@example.com', name: 'Jane Doe' }])
  })

  test('rejects duplicate email and invalid registration data', async () => {
    let databaseCalled = false
    const handler = createRegisterHandler({
      getPool: async () => ({
        query: async () => {
          databaseCalled = true
          const error = new Error('duplicate')
          error.code = '23505'
          throw error
        },
      }),
      hashPassword: async () => 'password-hash',
      createCookie: () => 'cookie',
      isConfigured: () => true,
    })

    const duplicate = responseRecorder()
    await handler(sameOriginRequest('POST', {
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'a-private-password',
    }), duplicate)
    assert.equal(duplicate.statusCode, 409)
    assert.equal(duplicate.body.error, 'EMAIL_TAKEN')
    assert.equal(databaseCalled, true)

    databaseCalled = false
    const invalid = responseRecorder()
    await handler(sameOriginRequest('POST', {
      name: 'J',
      email: 'not-an-email',
      password: 'short',
    }), invalid)
    assert.equal(invalid.statusCode, 400)
    assert.equal(databaseCalled, false)
  })

  test('keeps account creation successful when welcome email delivery fails', async () => {
    const handler = createRegisterHandler({
      getPool: async () => ({
        query: async () => ({
          rows: [{
            id: '550e8400-e29b-41d4-a716-446655440000',
            name: 'Jane Doe',
            email: 'jane@example.com',
            created_at: '2026-12-03T00:00:00.000Z',
          }],
        }),
      }),
      hashPassword: async () => 'password-hash',
      createCookie: () => 'cookie',
      isConfigured: () => true,
      schedule: scheduleEmail,
      sendEmail: async () => {
        const error = new Error('SMTP unavailable')
        error.code = 'SMTP_UNAVAILABLE'
        throw error
      },
    })
    const originalConsoleError = console.error
    console.error = () => {}
    try {
      const res = responseRecorder()
      await handler(sameOriginRequest('POST', {
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'a-private-password',
      }), res)
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(res.statusCode, 201)
      assert.equal(res.body.user.email, 'jane@example.com')
    } finally {
      console.error = originalConsoleError
    }
  })

  test('updates only the authenticated account name and email', async () => {
    let query
    const handler = createProfileHandler({
      getPool: async () => ({
        query: async (...args) => {
          query = args
          return {
            rows: [{
              id: '550e8400-e29b-41d4-a716-446655440000',
              name: 'Jane Doe',
              email: 'jane@example.com',
              created_at: '2026-12-03T00:00:00.000Z',
            }],
          }
        },
      }),
      getSessionId: () => '550e8400-e29b-41d4-a716-446655440000',
    })
    const res = responseRecorder()
    await handler(sameOriginRequest('PATCH', {
      name: '  Jane   Doe ',
      email: ' JANE@Example.com ',
    }), res)

    assert.equal(res.statusCode, 200)
    assert.match(query[0], /UPDATE athar_users/)
    assert.deepEqual(query[1], [
      'Jane Doe',
      'jane@example.com',
      '550e8400-e29b-41d4-a716-446655440000',
    ])
    assert.equal(res.body.user.email, 'jane@example.com')
  })

  test('rejects invalid profile data, unauthenticated updates and duplicate email', async () => {
    let databaseCalled = false
    const getPool = async () => {
      databaseCalled = true
      return {
        query: async () => {
          const error = new Error('duplicate')
          error.code = '23505'
          throw error
        },
      }
    }
    const authenticated = createProfileHandler({
      getPool,
      getSessionId: () => '550e8400-e29b-41d4-a716-446655440000',
    })
    const invalid = responseRecorder()
    await authenticated(sameOriginRequest('PATCH', {
      name: 'J',
      email: 'not-an-email',
    }), invalid)
    assert.equal(invalid.statusCode, 400)
    assert.equal(databaseCalled, false)

    const unauthenticated = createProfileHandler({
      getPool,
      getSessionId: () => null,
    })
    const unauthorized = responseRecorder()
    await unauthenticated(sameOriginRequest('PATCH', {
      name: 'Jane Doe',
      email: 'jane@example.com',
    }), unauthorized)
    assert.equal(unauthorized.statusCode, 401)
    assert.equal(databaseCalled, false)

    const duplicate = responseRecorder()
    await authenticated(sameOriginRequest('PATCH', {
      name: 'Jane Doe',
      email: 'taken@example.com',
    }), duplicate)
    assert.equal(duplicate.statusCode, 409)
    assert.equal(duplicate.body.error, 'EMAIL_TAKEN')
    assert.equal(databaseCalled, true)
  })

  test('logs in against stored hashes and never returns the hash', async () => {
    const handler = createLoginHandler({
      getPool: async () => ({
        query: async (_sql, values) => {
          assert.deepEqual(values, ['jane@example.com'])
          return {
            rows: [{
              id: '550e8400-e29b-41d4-a716-446655440000',
              name: 'Jane Doe',
              email: 'jane@example.com',
              password_hash: 'scrypt$test-salt$test-hash',
              created_at: '2026-12-03T00:00:00.000Z',
            }],
          }
        },
      }),
      verifyPassword: async (password, storedHash) => {
        assert.equal(password, 'a-private-password')
        assert.equal(storedHash, 'scrypt$test-salt$test-hash')
        return true
      },
      createCookie: () => 'athar_user_session=test; HttpOnly',
      isConfigured: () => true,
    })
    const res = responseRecorder()
    await handler(sameOriginRequest('POST', {
      email: ' JANE@example.com ',
      password: 'a-private-password',
    }), res)

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.user.email, 'jane@example.com')
    assert.equal('password_hash' in res.body.user, false)
  })

  test('hashes passwords and verifies them without storing plaintext', async () => {
    const storedHash = await hashPassword('a-private-password')
    assert.match(storedHash, /^scrypt\$/)
    assert.equal(storedHash.includes('a-private-password'), false)
    assert.equal(await verifyPassword('a-private-password', storedHash), true)
    assert.equal(await verifyPassword('a-different-password', storedHash), false)
  })

  test('authenticates sessions only with a valid signature', () => {
    process.env.ADMIN_SESSION_SECRET = 'a-test-secret-with-at-least-thirty-two-bytes'
    const userId = '550e8400-e29b-41d4-a716-446655440000'
    const cookie = createUserSessionCookie({ headers: {} }, userId)
    const cookieValue = cookie.split(';')[0]

    assert.equal(getUserSessionId({ headers: { cookie: cookieValue } }), userId)
    const [name, token] = cookieValue.split('=')
    assert.equal(getUserSessionId({ headers: { cookie: `${name}=${token.slice(0, -1)}x` } }), null)
  })

  test('returns only public user data when restoring a session', async () => {
    const userId = '550e8400-e29b-41d4-a716-446655440000'
    const handler = createSessionHandler({
      getSessionId: () => userId,
      getPool: async () => ({
        query: async () => ({
          rows: [{
            id: userId,
            name: 'Jane Doe',
            email: 'jane@example.com',
            created_at: '2026-12-03T00:00:00.000Z',
          }],
        }),
      }),
    })
    const res = responseRecorder()
    await handler({ method: 'GET', headers: {} }, res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.authenticated, true)
    assert.equal('password_hash' in res.body.user, false)
  })
})
