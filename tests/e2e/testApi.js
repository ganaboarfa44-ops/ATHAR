/**
 * Test-only backend for the browser tests (never deployed, never bundled).
 *
 * The app keeps accounts, sessions and initiative joins on the server
 * (api/auth/*, api/registrations.js). The browser tests run those REAL
 * handlers unchanged; only PostgreSQL is replaced by a small in-memory store
 * that understands the exact queries the handlers send, and e-mail is replaced
 * by a recorder. Nothing here talks to a database, Groq, Paymob or SMTP:
 * every other /api route answers 503 so a test can never reach a real service.
 *
 * The test runner (run.js) mounts this on its own preview/dev servers and
 * hands each suite a `backend` object to seed volunteers, inspect what the
 * server stored, log in by cookie and move the server's clock together with
 * the browser's (page.setToday).
 */
import { randomBytes, randomUUID } from 'node:crypto'
import logoutHandler from '../../api/auth/logout.js'
import { createLoginHandler } from '../../api/auth/login.js'
import { createRegisterHandler } from '../../api/auth/register.js'
import { createSessionHandler } from '../../api/auth/session.js'
import { hashPassword } from '../../api/_lib/passwords.js'
import { createUserSessionCookie } from '../../api/_lib/userSessions.js'
import { createRegistrationsHandler } from '../../api/registrations.js'
import { getInitiativeById } from '../../src/data/initiatives.js'
import { brokenInitiatives } from './fixtures/initiatives/brokenInitiatives.js'

const DAY_MS = 24 * 60 * 60 * 1000
const squash = (sql) => sql.replace(/\s+/g, ' ').trim()

/** A unique-constraint error shaped like the one `pg` throws (code 23505). */
function uniqueViolation() {
  const error = new Error('duplicate key value violates unique constraint')
  error.code = '23505'
  return error
}

/**
 * In-memory stand-in for the three tables the account and registration
 * handlers use. `query()` accepts only the statements those handlers send;
 * anything else throws, so a changed query fails loudly instead of silently.
 */
export function createTestDatabase({ now }) {
  const users = []
  const registrations = []
  /** initiative id -> promise chain, like pg_advisory_xact_lock(hashtext(id)) */
  const locks = new Map()

  const countFor = (initiativeId) => registrations.filter((entry) => entry.initiative_id === initiativeId).length
  const publicUser = ({ id, name, email, created_at }) => ({ id, name, email, created_at })

  async function run(sql, params = [], client) {
    const text = squash(sql)
    if (text === 'BEGIN') return { rows: [], rowCount: 0 }
    if (text === 'COMMIT' || text === 'ROLLBACK') {
      client?.releaseLocks()
      return { rows: [], rowCount: 0 }
    }
    if (text === 'SELECT pg_advisory_xact_lock(hashtext($1)::bigint)') {
      await client.lock(params[0])
      return { rows: [{}], rowCount: 1 }
    }

    // ----- athar_users
    if (text === 'INSERT INTO athar_users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at') {
      const [name, email, passwordHash] = params
      if (users.some((user) => user.email === email)) throw uniqueViolation()
      const user = { id: randomUUID(), name, email, password_hash: passwordHash, created_at: now() }
      users.push(user)
      return { rows: [publicUser(user)], rowCount: 1 }
    }
    if (text === 'SELECT id, name, email, password_hash, created_at FROM athar_users WHERE email = $1 LIMIT 1') {
      const user = users.find((entry) => entry.email === params[0])
      return { rows: user ? [{ ...user }] : [], rowCount: user ? 1 : 0 }
    }
    if (text === 'SELECT id, name, email, created_at FROM athar_users WHERE id = $1 LIMIT 1') {
      const user = users.find((entry) => entry.id === params[0])
      return { rows: user ? [publicUser(user)] : [], rowCount: user ? 1 : 0 }
    }
    if (text === 'SELECT name, email FROM athar_users WHERE id = $1 LIMIT 1') {
      const user = users.find((entry) => entry.id === params[0])
      return { rows: user ? [{ name: user.name, email: user.email }] : [], rowCount: user ? 1 : 0 }
    }
    if (text === 'UPDATE athar_users SET name = $1, email = $2 WHERE id = $3 RETURNING id, name, email, created_at') {
      const [name, email, id] = params
      const user = users.find((entry) => entry.id === id)
      if (!user) return { rows: [], rowCount: 0 }
      if (users.some((entry) => entry.id !== id && entry.email === email)) throw uniqueViolation()
      Object.assign(user, { name, email })
      return { rows: [publicUser(user)], rowCount: 1 }
    }

    // ----- athar_initiative_registrations
    if (text === 'SELECT initiative_id, COUNT(*)::int AS count FROM athar_initiative_registrations GROUP BY initiative_id') {
      const ids = [...new Set(registrations.map((entry) => entry.initiative_id))]
      const rows = ids.map((id) => ({ initiative_id: id, count: countFor(id) }))
      return { rows, rowCount: rows.length }
    }
    if (text === 'SELECT initiative_id AS "initiativeId", joined_at AS "joinedAt" FROM athar_initiative_registrations WHERE user_id = $1 ORDER BY joined_at') {
      const rows = registrations
        .filter((entry) => entry.user_id === params[0])
        .sort((a, b) => a.joined_at - b.joined_at)
        .map((entry) => ({ initiativeId: entry.initiative_id, joinedAt: entry.joined_at }))
      return { rows, rowCount: rows.length }
    }
    if (text === 'SELECT id FROM athar_initiative_registrations WHERE user_id = $1 AND initiative_id = $2 LIMIT 1') {
      const entry = registrations.find((row) => row.user_id === params[0] && row.initiative_id === params[1])
      return { rows: entry ? [{ id: entry.id }] : [], rowCount: entry ? 1 : 0 }
    }
    if (text === 'SELECT COUNT(*)::int AS count FROM athar_initiative_registrations WHERE initiative_id = $1') {
      return { rows: [{ count: countFor(params[0]) }], rowCount: 1 }
    }
    if (text === 'INSERT INTO athar_initiative_registrations (user_id, initiative_id) VALUES ($1, $2) RETURNING initiative_id AS "initiativeId", joined_at AS "joinedAt"') {
      const [userId, initiativeId] = params
      if (!users.some((user) => user.id === userId)) {
        const error = new Error('insert violates foreign key constraint')
        error.code = '23503'
        throw error
      }
      if (registrations.some((row) => row.user_id === userId && row.initiative_id === initiativeId)) throw uniqueViolation()
      const entry = { id: randomUUID(), user_id: userId, initiative_id: initiativeId, joined_at: now() }
      registrations.push(entry)
      return { rows: [{ initiativeId, joinedAt: entry.joined_at }], rowCount: 1 }
    }
    if (text === 'DELETE FROM athar_initiative_registrations WHERE user_id = $1 AND initiative_id = $2 RETURNING id') {
      const index = registrations.findIndex((row) => row.user_id === params[0] && row.initiative_id === params[1])
      if (index === -1) return { rows: [], rowCount: 0 }
      const [removed] = registrations.splice(index, 1)
      return { rows: [{ id: removed.id }], rowCount: 1 }
    }

    throw new Error(`Test database does not understand this query: ${text.slice(0, 120)}`)
  }

  function connect() {
    const held = []
    const client = {
      query: (sql, params) => run(sql, params, client),
      async lock(key) {
        const previous = locks.get(key) ?? Promise.resolve()
        let release
        const current = new Promise((resolve) => { release = resolve })
        locks.set(key, previous.then(() => current))
        held.push(release)
        await previous
      },
      releaseLocks() {
        while (held.length) held.pop()()
      },
      release() {
        client.releaseLocks()
      },
    }
    return client
  }

  const pool = {
    query: (sql, params) => run(sql, params),
    connect: async () => connect(),
  }

  return {
    pool,
    users,
    registrations,
    reset() {
      users.length = 0
      registrations.length = 0
      locks.clear()
    },
  }
}

/** Real initiatives plus the deliberately broken fixture ones (tests/e2e/fixtures/initiatives). */
function findInitiative(id) {
  return getInitiativeById(id) ?? brokenInitiatives.find((initiative) => initiative.id === id) ?? null
}

/**
 * Builds the test backend: the in-memory database, the real handlers wired to
 * it, a Connect middleware for Vite's servers, and the `backend` helpers the
 * suites use.
 */
export function createTestBackend() {
  // A fresh random value for this run only (the handlers refuse to create
  // sessions without one). It is never a real secret and never leaves the process.
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString('hex')

  let dayOffset = 0
  const now = () => new Date(Date.now() + dayOffset * DAY_MS)
  const db = createTestDatabase({ now })
  const getPool = async () => db.pool
  const emails = []
  const schedule = (task) => { void task() }
  const recordEmail = (kind) => async (message) => {
    emails.push({ kind, to: message.to, initiativeId: message.initiative?.id ?? null })
  }

  const auth = {
    '/session': createSessionHandler({ getPool }),
    '/register': createRegisterHandler({ getPool, schedule, sendEmail: recordEmail('welcome') }),
    '/login': createLoginHandler({ getPool }),
    '/logout': logoutHandler,
  }
  const registrationsHandler = createRegistrationsHandler({
    getPool,
    findInitiative,
    schedule,
    sendConfirmationEmail: recordEmail('participation'),
    now,
  })

  /** Connect middleware: serves /api/auth/* and /api/registrations; refuses every other /api route. */
  function middleware(req, res, next) {
    const { pathname } = new URL(req.url, 'http://localhost')
    if (!pathname.startsWith('/api/')) return next()
    const send = (status, body) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify(body))
    }
    Promise.resolve()
      .then(() => {
        if (pathname === '/api/registrations') return registrationsHandler(req, res)
        if (pathname.startsWith('/api/auth/') && auth[pathname.slice('/api/auth'.length)]) {
          return auth[pathname.slice('/api/auth'.length)](req, res)
        }
        return send(503, { error: 'NOT_AVAILABLE_IN_BROWSER_TESTS' })
      })
      .catch((error) => {
        console.error('Test backend error', error)
        if (!res.headersSent) send(500, { error: 'TEST_BACKEND_FAILED' })
      })
  }

  /** Vite plugin: registered before the app's own dev routes, so tests never use a real database. */
  const plugin = {
    name: 'athar-e2e-test-backend',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }

  const findUser = (email) => db.users.find((user) => user.email === email.trim().toLowerCase()) ?? null

  /** Helpers handed to every suite as `backend`. */
  function forSuite(page) {
    return {
      /** Rows as the server stored them (copies). */
      users: () => db.users.map((user) => ({ ...user })),
      registrations: () => db.registrations.map((entry) => ({ ...entry })),
      emails: () => emails.map((entry) => ({ ...entry })),
      findUser,
      /** Registrations of one initiative (optionally only one user's). */
      countFor: (initiativeId, userId) =>
        db.registrations.filter((entry) => entry.initiative_id === initiativeId && (!userId || entry.user_id === userId)).length,
      /** Create an account directly on the server (password hashed like the real register route). */
      async createUser(name, email, password = 'volunteer123') {
        const passwordHash = await hashPassword(password)
        const result = await db.pool.query(
          'INSERT INTO athar_users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at',
          [name, email.trim().toLowerCase(), passwordHash],
        )
        return result.rows[0]
      },
      /** Store a join for an existing user, bypassing capacity/date rules (like data saved earlier). */
      addRegistration(userId, initiativeId, joinedAt = new Date('2026-11-01T10:00:00.000Z')) {
        db.registrations.push({ id: randomUUID(), user_id: userId, initiative_id: initiativeId, joined_at: joinedAt })
      },
      removeRegistration(userId, initiativeId) {
        const index = db.registrations.findIndex((entry) => entry.user_id === userId && entry.initiative_id === initiativeId)
        if (index !== -1) db.registrations.splice(index, 1)
        return index !== -1
      },
      /**
       * `count` other volunteers who joined `initiativeId` (real user rows; they
       * never log in, so they get an unusable password hash instead of a slow scrypt one).
       */
      async addOthers(initiativeId, count, from = 0) {
        for (let i = from; i < from + count; i += 1) {
          const email = `other-${initiativeId}-${i}@example.test`
          let user = findUser(email)
          if (!user) {
            user = { id: randomUUID(), name: `Other Volunteer ${i}`, email, password_hash: 'unusable', created_at: new Date() }
            db.users.push(user)
          }
          this.addRegistration(user.id, initiativeId)
        }
      },
      /** Log the browser in as `userId` by setting the signed HttpOnly session cookie (as if logged in elsewhere). */
      async loginAs(userId) {
        const cookie = createUserSessionCookie({ headers: {} }, userId)
        const [pair] = cookie.split(';')
        const value = pair.slice(pair.indexOf('=') + 1)
        await page.send('Network.setCookie', {
          name: 'athar_user_session', value, url: page.baseUrl, path: '/', httpOnly: true, sameSite: 'Strict',
        })
      },
      /** End the browser's session cookie (as if it expired or was ended in another browser). */
      async logout() {
        await page.send('Network.deleteCookies', { name: 'athar_user_session', url: page.baseUrl })
      },
    }
  }

  return {
    plugin,
    forSuite,
    /** Called by the runner before every suite: empty tables, real clock. */
    reset() {
      db.reset()
      emails.length = 0
      dayOffset = 0
    },
    /** Move the server's "today" by whole days (the runner calls this from page.setToday). */
    setDayOffset(days) {
      dayOffset = days
    },
  }
}
