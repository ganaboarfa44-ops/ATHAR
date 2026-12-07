import { Pool } from 'pg'

let pool
let schemaReady
let usersSchemaReady

export function createDatabasePoolConfig(connectionString, env = process.env) {
  const url = new URL(connectionString)
  for (const parameter of [
    'ssl',
    'sslmode',
    'sslrootcert',
    'sslcert',
    'sslkey',
    'sslnegotiation',
    'uselibpqcompat',
  ]) {
    url.searchParams.delete(parameter)
  }

  const rejectUnauthorized = !(
    env.NODE_ENV === 'development' &&
    env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'false'
  )
  const ca = typeof env.DATABASE_SSL_CA === 'string'
    ? env.DATABASE_SSL_CA.replace(/\\n/g, '\n').trim()
    : ''

  return {
    connectionString: url.toString(),
    max: 1,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    ssl: {
      rejectUnauthorized,
      ...(ca ? { ca } : {}),
    },
  }
}

export async function getPool() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    const error = new Error('Database is not configured')
    error.code = 'DATABASE_NOT_CONFIGURED'
    throw error
  }

  if (!pool) {
    pool = new Pool(createDatabasePoolConfig(connectionString))
    pool.on('error', (error) => {
      console.error('PostgreSQL pool error', error.code ?? error.name)
    })
  }

  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS athar_chatbot_responses (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          question text NOT NULL,
          normalized_question text NOT NULL,
          keywords text[] NOT NULL DEFAULT '{}',
          answer text NOT NULL,
          language varchar(2) NOT NULL CHECK (language IN ('en', 'ar')),
          enabled boolean NOT NULL DEFAULT true,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          UNIQUE (language, normalized_question)
        )
      `)
    })().catch((error) => {
      schemaReady = undefined
      throw error
    })
  }
  await schemaReady
  return pool
}

export async function getUserPool() {
  const database = await getPool()
  if (!usersSchemaReady) {
    usersSchemaReady = database.query(`
      CREATE TABLE IF NOT EXISTS athar_users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name varchar(60) NOT NULL,
        email varchar(254) NOT NULL UNIQUE,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `).catch((error) => {
      usersSchemaReady = undefined
      throw error
    })
  }
  await usersSchemaReady
  return database
}
