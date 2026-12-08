import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { validateProfile } from '../../src/utils/validation.js'

describe('account profile validation', () => {
  test('accepts a valid name and email', () => {
    assert.deepEqual(validateProfile({
      name: '  Jane Doe ',
      email: 'jane@example.com',
    }), {})
  })

  test('rejects a short name and malformed email', () => {
    const errors = validateProfile({ name: 'J', email: 'bad-email' })
    assert.equal(errors.name.key, 'auth.errors.nameShort')
    assert.equal(errors.email.key, 'auth.errors.emailInvalid')
  })
})
