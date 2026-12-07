import { hasSameOrigin, readJsonBody, sendJson } from '../_lib/http.js'

const PAYMOB_API = 'https://accept.paymob.com/api'
const PHONE_PATTERN = /^\+?[0-9\s().-]{7,24}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function amountToCents(value) {
  const amount = typeof value === 'string'
    ? value.trim()
    : typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : ''
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return null
  const [whole, fraction = ''] = amount.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(cents) && cents >= 100 ? cents : null
}

function validateDonor(body) {
  if (!body || typeof body !== 'object') return null
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  if (
    name.length < 2 ||
    name.length > 120 ||
    email.length > 254 ||
    !EMAIL_PATTERN.test(email) ||
    !PHONE_PATTERN.test(phone)
  ) return null

  const phoneDigits = phone.replace(/\D/g, '')
  if (phoneDigits.length < 7 || phoneDigits.length > 15) return null
  const nameParts = name.split(/\s+/)
  const firstName = nameParts.shift()
  return {
    name,
    email,
    phone: phone.startsWith('+') ? `+${phoneDigits}` : phoneDigits,
    firstName,
    lastName: nameParts.join(' ') || 'Donor',
  }
}

function paymobConfig(env) {
  const integrationId = env.PAYMOB_INTEGRATION_ID
  const iframeId = env.PAYMOB_IFRAME_ID
  if (
    !env.PAYMOB_API_KEY ||
    typeof integrationId !== 'string' ||
    !/^\d+$/.test(integrationId) ||
    typeof iframeId !== 'string' ||
    !/^\d+$/.test(iframeId)
  ) return null
  return { apiKey: env.PAYMOB_API_KEY, integrationId: Number(integrationId), iframeId }
}

async function postPaymob(fetchPaymob, url, payload, stage) {
  const response = await fetchPaymob(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12_000),
  })
  let result
  try {
    result = await response.json()
  } catch {
    const error = new Error('Invalid Paymob response')
    error.stage = stage
    error.status = response.status
    throw error
  }
  if (!response.ok) {
    const error = new Error('Paymob request failed')
    error.stage = stage
    error.status = response.status
    throw error
  }
  return result
}

export function createPaymobCheckoutHandler({
  fetchPaymob = (...args) => fetch(...args),
  env = process.env,
} = {}) {
  return async function paymobCheckoutHandler(req, res) {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { Allow: 'POST' })
    }
    if (!hasSameOrigin(req)) return sendJson(res, 403, { error: 'ORIGIN_NOT_ALLOWED' })

    let body
    try {
      body = await readJsonBody(req, 8_000)
    } catch (error) {
      return sendJson(res, error.status ?? 400, { error: 'INVALID_REQUEST' })
    }

    const amountCents = amountToCents(body?.amount)
    const donor = validateDonor(body?.donor)
    const config = paymobConfig(env)
    if (!config) return sendJson(res, 503, { error: 'PAYMENT_NOT_CONFIGURED' })
    if (amountCents === null || !donor) {
      return sendJson(res, 400, { error: 'INVALID_DONATION' })
    }

    try {
      const auth = await postPaymob(
        fetchPaymob,
        `${PAYMOB_API}/auth/tokens`,
        { api_key: config.apiKey },
        'authentication',
      )
      if (typeof auth.token !== 'string' || !auth.token) {
        const error = new Error('Paymob auth response missing token')
        error.stage = 'authentication'
        throw error
      }

      const order = await postPaymob(
        fetchPaymob,
        `${PAYMOB_API}/ecommerce/orders`,
        {
          auth_token: auth.token,
          delivery_needed: false,
          amount_cents: amountCents,
          currency: 'EGP',
          items: [],
        },
        'order registration',
      )
      if (order.id === undefined || order.id === null || String(order.id) === '') {
        const error = new Error('Paymob order response missing id')
        error.stage = 'order registration'
        throw error
      }

      const payment = await postPaymob(
        fetchPaymob,
        `${PAYMOB_API}/acceptance/payment_keys`,
        {
          auth_token: auth.token,
          amount_cents: amountCents,
          expiration: 3600,
          order_id: order.id,
          billing_data: {
            apartment: 'NA',
            first_name: donor.firstName,
            last_name: donor.lastName,
            street: 'NA',
            building: 'NA',
            phone_number: donor.phone,
            city: 'Cairo',
            country: 'EG',
            email: donor.email,
            floor: 'NA',
            state: 'Cairo',
            postal_code: '00000',
            shipping_method: 'NA',
          },
          currency: 'EGP',
          integration_id: config.integrationId,
        },
        'payment key',
      )
      if (typeof payment.token !== 'string' || !payment.token) {
        const error = new Error('Paymob payment response missing token')
        error.stage = 'payment key'
        throw error
      }

      const checkoutUrl = new URL(
        `/api/acceptance/iframes/${config.iframeId}`,
        'https://accept.paymob.com',
      )
      checkoutUrl.searchParams.set('payment_token', payment.token)
      return sendJson(res, 200, { checkoutUrl: checkoutUrl.toString() })
    } catch (error) {
      console.error(
        'Paymob checkout failed',
        error.stage ?? 'request',
        error.status ?? error.name,
      )
      return sendJson(res, 502, { error: 'PAYMENT_PROVIDER_FAILED' })
    }
  }
}

export default createPaymobCheckoutHandler()
