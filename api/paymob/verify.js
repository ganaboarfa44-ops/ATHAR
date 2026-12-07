import { createHmac, timingSafeEqual } from 'node:crypto'
import { sendJson } from '../_lib/http.js'

export const PAYMOB_HMAC_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
]

function verifyHmac(params, secret) {
  const values = PAYMOB_HMAC_FIELDS.map((field) => params.get(field))
  const supplied = params.get('hmac')
  if (
    values.some((value) => value === null) ||
    typeof supplied !== 'string' ||
    !/^[a-f\d]{128}$/i.test(supplied)
  ) return false

  const message = values.join('')
  const expected = createHmac('sha512', secret).update(message).digest()
  const actual = Buffer.from(supplied, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export function createPaymobVerifyHandler({ env = process.env } = {}) {
  return function paymobVerifyHandler(req, res) {
    if (req.method !== 'GET') {
      return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET' })
    }
    if (!env.PAYMOB_HMAC_SECRET || !env.PAYMOB_INTEGRATION_ID) {
      return sendJson(res, 503, { error: 'PAYMENT_NOT_CONFIGURED' })
    }

    let params
    try {
      params = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`).searchParams
    } catch {
      return sendJson(res, 400, { error: 'INVALID_PAYMENT_RESULT' })
    }

    if (!verifyHmac(params, env.PAYMOB_HMAC_SECRET)) {
      return sendJson(res, 400, { error: 'INVALID_PAYMENT_SIGNATURE' })
    }
    if (params.get('integration_id') !== env.PAYMOB_INTEGRATION_ID) {
      return sendJson(res, 400, { error: 'INVALID_PAYMENT_INTEGRATION' })
    }

    const success = params.get('success') === 'true' &&
      params.get('pending') === 'false' &&
      params.get('error_occured') === 'false' &&
      params.get('is_auth') === 'true' &&
      params.get('is_capture') === 'true' &&
      params.get('is_refunded') === 'false' &&
      params.get('is_voided') === 'false'
    return sendJson(res, 200, { verified: true, success })
  }
}

export default createPaymobVerifyHandler()
