import { getRegistrationPool } from './_lib/db.js'
import { sendParticipationConfirmationEmail, scheduleEmail } from './_lib/email.js'
import { hasSameOrigin, readJsonBody, sendJson } from './_lib/http.js'
import { getUserSessionId } from './_lib/userSessions.js'
import { getInitiativeById } from '../src/data/initiatives.js'
import { getGovernorate } from '../src/data/governorates.js'
import { getAvailability } from '../src/utils/availability.js'

const INITIATIVE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function databaseFailure(error, res) {
  console.error('Initiative registrations request failed', error.code ?? error.name)
  const unavailable = error.code === 'DATABASE_NOT_CONFIGURED'
  return sendJson(res, unavailable ? 503 : 500, {
    error: unavailable ? 'DATABASE_NOT_CONFIGURED' : 'STORAGE_FAILED',
  })
}

function validInitiativeId(body) {
  return body &&
    typeof body.initiativeId === 'string' &&
    body.initiativeId.length <= 64 &&
    INITIATIVE_ID_PATTERN.test(body.initiativeId)
    ? body.initiativeId
    : null
}

async function registrationCounts(pool) {
  const result = await pool.query(`
    SELECT initiative_id, COUNT(*)::int AS count
    FROM athar_initiative_registrations
    GROUP BY initiative_id
  `)
  return Object.fromEntries(result.rows.map((row) => [row.initiative_id, Number(row.count)]))
}

export function createRegistrationsHandler({
  getPool: getPoolImpl = getRegistrationPool,
  getSessionId = getUserSessionId,
  findInitiative = getInitiativeById,
  findGovernorate = getGovernorate,
  availabilityFor = getAvailability,
  sendConfirmationEmail = sendParticipationConfirmationEmail,
  schedule: scheduleImpl = scheduleEmail,
  now = () => new Date(),
} = {}) {
  return async function registrationsHandler(req, res) {
    if (req.method === 'GET') {
      try {
        const pool = await getPoolImpl()
        const counts = await registrationCounts(pool)
        const userId = getSessionId(req)
        const result = userId
          ? await pool.query(
            `SELECT initiative_id AS "initiativeId", joined_at AS "joinedAt"
             FROM athar_initiative_registrations
             WHERE user_id = $1
             ORDER BY joined_at`,
            [userId],
          )
          : { rows: [] }
        const registrations = result.rows.map((row) => ({ ...row, userId }))
        return sendJson(res, 200, { registrations, counts })
      } catch (error) {
        return databaseFailure(error, res)
      }
    }

    if (!['POST', 'DELETE'].includes(req.method)) {
      return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET, POST, DELETE' })
    }
    if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })

    const userId = getSessionId(req)
    if (!userId) return sendJson(res, 401, { error: 'NOT_AUTHENTICATED' })

    let body
    try {
      body = await readJsonBody(req, 1_000)
    } catch (error) {
      return sendJson(res, error.status ?? 400, { error: 'INVALID_REQUEST' })
    }
    const initiativeId = validInitiativeId(body)
    if (!initiativeId) return sendJson(res, 400, { error: 'INVALID_INPUT' })

    const initiative = findInitiative(initiativeId)
    if (!initiative) return sendJson(res, 404, { error: 'INITIATIVE_NOT_FOUND' })

    try {
      const pool = await getPoolImpl()
      if (req.method === 'DELETE') {
        const client = await pool.connect()
        let transactionOpen = false
        try {
          await client.query('BEGIN')
          transactionOpen = true
          await client.query(
            'SELECT pg_advisory_xact_lock(hashtext($1)::bigint)',
            [initiativeId],
          )
          const result = await client.query(
            `DELETE FROM athar_initiative_registrations
             WHERE user_id = $1 AND initiative_id = $2
             RETURNING id`,
            [userId, initiativeId],
          )
          if (result.rowCount === 0) {
            await client.query('ROLLBACK')
            transactionOpen = false
            return sendJson(res, 404, { error: 'NOT_JOINED' })
          }
          const counts = await registrationCounts(client)
          await client.query('COMMIT')
          transactionOpen = false
          return sendJson(res, 200, { removed: true, counts })
        } catch (error) {
          if (transactionOpen) {
            try {
              await client.query('ROLLBACK')
            } catch (rollbackError) {
              console.error('Could not roll back initiative cancellation', rollbackError.code ?? rollbackError.name)
            }
          }
          throw error
        } finally {
          client.release()
        }
      }

      const client = await pool.connect()
      let transactionOpen = false
      try {
        await client.query('BEGIN')
        transactionOpen = true
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtext($1)::bigint)',
          [initiativeId],
        )

        const existing = await client.query(
          `SELECT id
           FROM athar_initiative_registrations
           WHERE user_id = $1 AND initiative_id = $2
           LIMIT 1`,
          [userId, initiativeId],
        )
        if (existing.rows.length) {
          await client.query('ROLLBACK')
          transactionOpen = false
          return sendJson(res, 409, { error: 'ALREADY_JOINED' })
        }

        const countResult = await client.query(
          `SELECT COUNT(*)::int AS count
           FROM athar_initiative_registrations
           WHERE initiative_id = $1`,
          [initiativeId],
        )
        const joinedCount = Number(countResult.rows[0]?.count ?? 0)
        const availability = availabilityFor(initiative, joinedCount, now())
        if (!availability.canJoin) {
          await client.query('ROLLBACK')
          transactionOpen = false
          return sendJson(res, 409, { error: availability.status.toUpperCase() })
        }

        const userResult = await client.query(
          'SELECT name, email FROM athar_users WHERE id = $1 LIMIT 1',
          [userId],
        )
        const participant = userResult.rows[0]
        if (!participant) {
          await client.query('ROLLBACK')
          transactionOpen = false
          return sendJson(res, 401, { error: 'NOT_AUTHENTICATED' })
        }

        const inserted = await client.query(
          `INSERT INTO athar_initiative_registrations (user_id, initiative_id)
           VALUES ($1, $2)
           RETURNING initiative_id AS "initiativeId", joined_at AS "joinedAt"`,
          [userId, initiativeId],
        )
        await client.query('COMMIT')
        transactionOpen = false

        const location = findGovernorate(initiative.governorate)
        const emailInitiative = {
          ...initiative,
          governorate: location?.ar ?? initiative.governorate,
        }
        try {
          scheduleImpl(
            () => sendConfirmationEmail({
              to: participant.email,
              name: participant.name,
              initiative: emailInitiative,
            }),
            'participation confirmation',
          )
        } catch (error) {
          console.error('Could not schedule participation confirmation email', error.code ?? error.name)
        }

        return sendJson(res, 201, {
          registration: { ...inserted.rows[0], userId },
          counts: { [initiativeId]: joinedCount + 1 },
        })
      } catch (error) {
        if (transactionOpen) {
          try {
            await client.query('ROLLBACK')
          } catch (rollbackError) {
            console.error('Could not roll back initiative registration', rollbackError.code ?? rollbackError.name)
          }
        }
        throw error
      } finally {
        client.release()
      }
    } catch (error) {
      return databaseFailure(error, res)
    }
  }
}

export default createRegistrationsHandler()
