import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { describe, test } from 'node:test'
import {
  createPaymobCheckoutHandler,
} from '../../api/paymob/checkout.js'
import {
  createPaymobVerifyHandler,
  PAYMOB_HMAC_FIELDS,
} from '../../api/paymob/verify.js'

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

function checkoutRequest(body) {
  return {
    method: 'POST',
    headers: {
      origin: 'http://localhost:5173',
      host: 'localhost:5173',
    },
    body,
  }
}

const checkoutEnv = {
  PAYMOB_API_KEY: 'test-api-key',
  PAYMOB_INTEGRATION_ID: '12345',
  PAYMOB_IFRAME_ID: '67890',
}

const donor = {
  name: 'Amina Hassan',
  email: 'amina@example.com',
  phone: '+201001234567',
}

describe('Paymob checkout', () => {
  test('requests authentication, registers the order, then creates the payment key', async () => {
    const calls = []
    const providerResponses = [
      { token: 'auth-token' },
      { id: 98765 },
      { token: 'payment-token' },
    ]
    const handler = createPaymobCheckoutHandler({
      env: checkoutEnv,
      fetchPaymob: async (url, options) => {
        calls.push({ url, options, body: JSON.parse(options.body) })
        return {
          ok: true,
          status: 200,
          json: async () => providerResponses.shift(),
        }
      },
    })
    const res = responseRecorder()

    await handler(checkoutRequest({ amount: '123.45', donor }), res)

    assert.equal(res.statusCode, 200)
    assert.deepEqual(calls.map((call) => call.url), [
      'https://accept.paymob.com/api/auth/tokens',
      'https://accept.paymob.com/api/ecommerce/orders',
      'https://accept.paymob.com/api/acceptance/payment_keys',
    ])
    assert.deepEqual(calls[0].body, { api_key: 'test-api-key' })
    assert.equal(calls[1].body.amount_cents, 12345)
    assert.equal(calls[1].body.currency, 'EGP')
    assert.equal(calls[2].body.order_id, 98765)
    assert.equal(calls[2].body.integration_id, 12345)
    assert.equal(calls[2].body.billing_data.email, donor.email)
    assert.equal(
      res.body.checkoutUrl,
      'https://accept.paymob.com/api/acceptance/iframes/67890?payment_token=payment-token',
    )
  })

  test('rejects invalid amounts before contacting Paymob', async () => {
    let providerCalled = false
    const handler = createPaymobCheckoutHandler({
      env: checkoutEnv,
      fetchPaymob: async () => {
        providerCalled = true
        throw new Error('Should not call Paymob')
      },
    })
    const res = responseRecorder()

    await handler(checkoutRequest({ amount: '1.999', donor }), res)

    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'INVALID_DONATION')
    assert.equal(providerCalled, false)
  })

  test('rejects cross-origin checkout requests', async () => {
    const handler = createPaymobCheckoutHandler({ env: checkoutEnv })
    const res = responseRecorder()

    await handler({
      ...checkoutRequest({ amount: '10', donor }),
      headers: { origin: 'https://other.example', host: 'localhost:5173' },
    }, res)

    assert.equal(res.statusCode, 403)
    assert.equal(res.body.error, 'ORIGIN_NOT_ALLOWED')
  })
})

describe('Paymob payment result verification', () => {
  test('accepts a signed successful payment and rejects altered transaction data', () => {
    const secret = 'test-hmac-secret'
    const values = {
      amount_cents: '12345',
      created_at: '2026-12-07T18:00:00.000000Z',
      currency: 'EGP',
      error_occured: 'false',
      has_parent_transaction: 'false',
      id: '7654321',
      integration_id: '12345',
      is_3d_secure: 'true',
      is_auth: 'true',
      is_capture: 'true',
      is_refunded: 'false',
      is_standalone_payment: 'true',
      is_voided: 'false',
      order: '98765',
      owner: '123456',
      pending: 'false',
      'source_data.pan': '2346',
      'source_data.sub_type': 'MasterCard',
      'source_data.type': 'card',
      success: 'true',
    }
    const signedValues = PAYMOB_HMAC_FIELDS.map((field) => values[field]).join('')
    const hmac = createHmac('sha512', secret).update(signedValues).digest('hex')
    const params = new URLSearchParams({ ...values, hmac })
    const handler = createPaymobVerifyHandler({
      env: { PAYMOB_HMAC_SECRET: secret, PAYMOB_INTEGRATION_ID: '12345' },
    })
    const successResponse = responseRecorder()
    handler({
      method: 'GET',
      url: `/api/paymob/verify?${params.toString()}`,
      headers: { host: 'localhost:5173' },
    }, successResponse)

    assert.equal(successResponse.statusCode, 200)
    assert.deepEqual(successResponse.body, { verified: true, success: true })

    params.set('amount_cents', '1')
    const alteredResponse = responseRecorder()
    handler({
      method: 'GET',
      url: `/api/paymob/verify?${params.toString()}`,
      headers: { host: 'localhost:5173' },
    }, alteredResponse)

    assert.equal(alteredResponse.statusCode, 400)
    assert.equal(alteredResponse.body.error, 'INVALID_PAYMENT_SIGNATURE')
  })
})
