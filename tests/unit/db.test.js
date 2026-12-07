import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { createDatabasePoolConfig } from '../../api/_lib/db.js'

describe('database TLS configuration', () => {
  test('uses the supplied CA while keeping certificate verification enabled', () => {
    const config = createDatabasePoolConfig(
      'postgresql://user:password@db.example.test:6543/postgres?sslmode=require&application_name=athar',
      {
        NODE_ENV: 'production',
        DATABASE_SSL_REJECT_UNAUTHORIZED: 'false',
        DATABASE_SSL_CA: '-----BEGIN CERTIFICATE-----\\nCA_DATA\\n-----END CERTIFICATE-----',
      },
    )

    assert.equal(config.ssl.rejectUnauthorized, true)
    assert.equal(config.ssl.ca, '-----BEGIN CERTIFICATE-----\nCA_DATA\n-----END CERTIFICATE-----')
    assert.equal(config.connectionString.includes('sslmode='), false)
    assert.equal(new URL(config.connectionString).searchParams.get('application_name'), 'athar')
  })

  test('allows the certificate-verification override only in local development', () => {
    const connectionString = 'postgresql://user:password@db.example.test:5432/postgres'
    assert.equal(
      createDatabasePoolConfig(connectionString, {
        NODE_ENV: 'development',
        DATABASE_SSL_REJECT_UNAUTHORIZED: 'false',
      }).ssl.rejectUnauthorized,
      false,
    )
    assert.equal(
      createDatabasePoolConfig(connectionString, {
        NODE_ENV: 'production',
        DATABASE_SSL_REJECT_UNAUTHORIZED: 'false',
      }).ssl.rejectUnauthorized,
      true,
    )
  })
})
