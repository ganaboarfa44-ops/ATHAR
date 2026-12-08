import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { createRegistrationsHandler } from '../../api/registrations.js'
import { scheduleEmail } from '../../api/_lib/email.js'

const USER_ID = '550e8400-e29b-41d4-a716-446655440000'
const INITIATIVE = {
  id: 'nile-cleanup',
  title: { en: 'Nile Clean-Up', ar: 'تنظيف النيل' },
  date: '2026-12-20',
  durationHours: 4,
  volunteersNeeded: 2,
  governorate: 'cairo',
}
const USER = { name: 'Jane Doe', email: 'jane@example.com' }
const NOW = new Date('2026-12-12T12:00:00')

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

function request(method, body) {
  return {
    method,
    headers: { origin: 'http://localhost:5173', host: 'localhost:5173' },
    body,
  }
}

function createDatabase(initialRegistrations = []) {
  const registrations = [...initialRegistrations]
  const queries = []
  const client = {
    async query(sql, values = []) {
      const statement = sql.replace(/\s+/g, ' ').trim()
      queries.push(statement)
      if (statement === 'BEGIN' || statement === 'COMMIT' || statement === 'ROLLBACK') {
        return { rows: [] }
      }
      if (statement.includes('pg_advisory_xact_lock')) return { rows: [] }
      if (statement.startsWith('DELETE FROM athar_initiative_registrations')) {
        const index = registrations.findIndex(
          (entry) => entry.userId === values[0] && entry.initiativeId === values[1],
        )
        if (index < 0) return { rowCount: 0, rows: [] }
        registrations.splice(index, 1)
        return { rowCount: 1, rows: [{ id: 'deleted' }] }
      }
      if (statement.includes('GROUP BY initiative_id')) {
        const counts = new Map()
        for (const entry of registrations) {
          counts.set(entry.initiativeId, (counts.get(entry.initiativeId) ?? 0) + 1)
        }
        return {
          rows: [...counts].map(([initiative_id, count]) => ({ initiative_id, count })),
        }
      }
      if (statement.includes('SELECT id FROM athar_initiative_registrations')) {
        return {
          rows: registrations
            .filter((entry) => entry.userId === values[0] && entry.initiativeId === values[1])
            .map(() => ({ id: 'existing' })),
        }
      }
      if (statement.includes('COUNT(*)::int AS count')) {
        return {
          rows: [{
            count: registrations.filter((entry) => entry.initiativeId === values[0]).length,
          }],
        }
      }
      if (statement.includes('SELECT name, email FROM athar_users')) return { rows: [USER] }
      if (statement.includes('INSERT INTO athar_initiative_registrations')) {
        const registration = {
          userId: values[0],
          initiativeId: values[1],
          joinedAt: '2026-12-12T10:00:00.000Z',
        }
        registrations.push(registration)
        return {
          rows: [{ initiativeId: registration.initiativeId, joinedAt: registration.joinedAt }],
        }
      }
      throw new Error(`Unexpected client SQL: ${statement}`)
    },
    release() {},
  }

  const pool = {
    async connect() {
      return client
    },
    async query(sql, values = []) {
      const statement = sql.replace(/\s+/g, ' ').trim()
      queries.push(statement)
      if (statement.includes('GROUP BY initiative_id')) {
        const counts = new Map()
        for (const entry of registrations) {
          counts.set(entry.initiativeId, (counts.get(entry.initiativeId) ?? 0) + 1)
        }
        return {
          rows: [...counts].map(([initiative_id, count]) => ({ initiative_id, count })),
        }
      }
      if (statement.includes('WHERE user_id = $1') && statement.startsWith('SELECT')) {
        return {
          rows: registrations
            .filter((entry) => entry.userId === values[0])
            .map(({ initiativeId, joinedAt }) => ({ initiativeId, joinedAt })),
        }
      }
      if (statement.startsWith('DELETE FROM athar_initiative_registrations')) {
        const index = registrations.findIndex(
          (entry) => entry.userId === values[0] && entry.initiativeId === values[1],
        )
        if (index < 0) return { rowCount: 0, rows: [] }
        registrations.splice(index, 1)
        return { rowCount: 1, rows: [{ id: 'deleted' }] }
      }
      throw new Error(`Unexpected pool SQL: ${statement}`)
    },
  }
  return { pool, registrations, queries }
}

function makeHandler({ database, ...overrides }) {
  return createRegistrationsHandler({
    getPool: async () => database.pool,
    getSessionId: () => USER_ID,
    findInitiative: () => INITIATIVE,
    findGovernorate: () => ({ ar: 'القاهرة' }),
    now: () => NOW,
    ...overrides,
  })
}

describe('initiative registration API', () => {
  test('requires an authenticated same-origin request before database access', async () => {
    let databaseAccessed = false
    const getPool = async () => {
      databaseAccessed = true
      throw new Error('Database should not be accessed')
    }
    const unauthenticated = createRegistrationsHandler({
      getPool,
      getSessionId: () => null,
      findInitiative: () => INITIATIVE,
    })
    const unauthenticatedResponse = responseRecorder()
    await unauthenticated(request('POST', { initiativeId: INITIATIVE.id }), unauthenticatedResponse)
    assert.equal(unauthenticatedResponse.statusCode, 401)
    assert.equal(databaseAccessed, false)

    const crossOrigin = createRegistrationsHandler({
      getPool,
      getSessionId: () => USER_ID,
      findInitiative: () => INITIATIVE,
    })
    const crossOriginRequest = request('POST', { initiativeId: INITIATIVE.id })
    crossOriginRequest.headers.origin = 'https://attacker.example'
    const crossOriginResponse = responseRecorder()
    await crossOrigin(crossOriginRequest, crossOriginResponse)
    assert.equal(crossOriginResponse.statusCode, 403)
    assert.equal(databaseAccessed, false)
  })

  test('lists the signed-in user registrations and global counts', async () => {
    const database = createDatabase([
      { userId: USER_ID, initiativeId: INITIATIVE.id, joinedAt: '2026-12-11T00:00:00.000Z' },
      { userId: 'another-user', initiativeId: INITIATIVE.id, joinedAt: '2026-12-12T00:00:00.000Z' },
    ])
    const handler = makeHandler({ database })
    const res = responseRecorder()

    await handler(request('GET'), res)

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.counts[INITIATIVE.id], 2)
    assert.deepEqual(res.body.registrations, [{
      userId: USER_ID,
      initiativeId: INITIATIVE.id,
      joinedAt: '2026-12-11T00:00:00.000Z',
    }])
  })

  test('commits a registration before scheduling its confirmation email', async () => {
    const database = createDatabase([
      { userId: 'another-user', initiativeId: INITIATIVE.id, joinedAt: '2026-12-11T00:00:00.000Z' },
    ])
    let scheduled
    const sent = []
    const handler = makeHandler({
      database,
      schedule: (task, label) => {
        assert.ok(database.queries.includes('COMMIT'))
        scheduled = { task, label }
      },
      sendConfirmationEmail: async (message) => { sent.push(message) },
    })
    const res = responseRecorder()

    await handler(request('POST', { initiativeId: INITIATIVE.id }), res)

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.counts[INITIATIVE.id], 2)
    assert.equal(scheduled.label, 'participation confirmation')
    assert.deepEqual(sent, [])
    await scheduled.task()
    assert.deepEqual(sent, [{
      to: USER.email,
      name: USER.name,
      initiative: { ...INITIATIVE, governorate: 'القاهرة' },
    }])
    assert.ok(database.queries.indexOf('BEGIN') < database.queries.findIndex((query) => query.includes('pg_advisory_xact_lock')))
  })

  test('rejects duplicate and full registrations without scheduling email', async () => {
    const duplicateDatabase = createDatabase([
      { userId: USER_ID, initiativeId: INITIATIVE.id, joinedAt: '2026-12-11T00:00:00.000Z' },
    ])
    let scheduled = false
    const duplicateHandler = makeHandler({
      database: duplicateDatabase,
      schedule: () => { scheduled = true },
    })
    const duplicateResponse = responseRecorder()
    await duplicateHandler(request('POST', { initiativeId: INITIATIVE.id }), duplicateResponse)
    assert.equal(duplicateResponse.statusCode, 409)
    assert.equal(duplicateResponse.body.error, 'ALREADY_JOINED')
    assert.equal(scheduled, false)

    const fullDatabase = createDatabase([
      { userId: 'first-user', initiativeId: INITIATIVE.id, joinedAt: '2026-12-11T00:00:00.000Z' },
      { userId: 'second-user', initiativeId: INITIATIVE.id, joinedAt: '2026-12-11T00:00:00.000Z' },
    ])
    const fullHandler = makeHandler({
      database: fullDatabase,
      schedule: () => { scheduled = true },
    })
    const fullResponse = responseRecorder()
    await fullHandler(request('POST', { initiativeId: INITIATIVE.id }), fullResponse)
    assert.equal(fullResponse.statusCode, 409)
    assert.equal(fullResponse.body.error, 'FULL')
    assert.equal(scheduled, false)
  })

  test('keeps a committed registration successful when confirmation email delivery fails', async () => {
    const database = createDatabase()
    const handler = makeHandler({
      database,
      schedule: scheduleEmail,
      sendConfirmationEmail: async () => {
        const error = new Error('SMTP unavailable')
        error.code = 'SMTP_UNAVAILABLE'
        throw error
      },
    })
    const originalConsoleError = console.error
    console.error = () => {}
    try {
      const res = responseRecorder()
      await handler(request('POST', { initiativeId: INITIATIVE.id }), res)
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(res.statusCode, 201)
      assert.equal(database.registrations.length, 1)
    } finally {
      console.error = originalConsoleError
    }
  })

  test('cancels the signed-in user registration and returns refreshed counts', async () => {
    const database = createDatabase([
      { userId: USER_ID, initiativeId: INITIATIVE.id, joinedAt: '2026-12-11T00:00:00.000Z' },
      { userId: 'another-user', initiativeId: INITIATIVE.id, joinedAt: '2026-12-12T00:00:00.000Z' },
    ])
    const handler = makeHandler({ database })
    const res = responseRecorder()

    await handler(request('DELETE', { initiativeId: INITIATIVE.id }), res)

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.counts[INITIATIVE.id], 1)
    assert.equal(database.registrations.length, 1)
  })
})
