import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { createEmailService } from '../../api/_lib/email.js'

function createService(env = { SMTP_USER: 'athar@example.com', SMTP_PASS: 'test-app-password' }) {
  let transportConfig
  let sentMessage
  const service = createEmailService({
    env,
    createTransport: (config) => {
      transportConfig = config
      return {
        async sendMail(message) {
          sentMessage = message
          return { messageId: 'test-message' }
        },
      }
    },
  })
  return {
    service,
    get transportConfig() { return transportConfig },
    get sentMessage() { return sentMessage },
  }
}

describe('transactional email service', () => {
  test('sends an escaped responsive Arabic welcome email through Gmail SMTP', async () => {
    const email = createService()
    await email.service.sendWelcome({
      to: 'jane@example.com',
      name: '<Jane & Co>',
    })

    assert.deepEqual(email.transportConfig, {
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: 'athar@example.com', pass: 'test-app-password' },
      connectionTimeout: 5_000,
      greetingTimeout: 5_000,
      socketTimeout: 8_000,
    })
    assert.equal(email.sentMessage.to, 'jane@example.com')
    assert.match(email.sentMessage.subject, /أثر/)
    assert.match(email.sentMessage.html, /lang="ar" dir="rtl"/)
    assert.match(email.sentMessage.html, /@media only screen/)
    assert.match(email.sentMessage.html, /&lt;Jane &amp; Co&gt;/)
    assert.doesNotMatch(email.sentMessage.html, /<Jane & Co>/)
  })

  test('includes participant, initiative, date and duration in the confirmation email', async () => {
    const email = createService()
    await email.service.sendParticipationConfirmation({
      to: 'jane@example.com',
      name: 'Jane Doe',
      initiative: {
        title: { ar: 'تنظيف النيل' },
        date: '2026-12-20',
        durationHours: 4,
        governorate: 'القاهرة',
      },
    })

    assert.match(email.sentMessage.text, /اسم المشارك: Jane Doe/)
    assert.match(email.sentMessage.text, /اسم المبادرة: تنظيف النيل/)
    assert.match(email.sentMessage.text, /موعد المبادرة:/)
    assert.match(email.sentMessage.text, /مدة المبادرة: 4 ساعة/)
    assert.match(email.sentMessage.html, /القاهرة/)
  })

  test('reports missing Gmail credentials instead of attempting delivery', async () => {
    const email = createService({ SMTP_USER: '', SMTP_PASS: '' })
    await assert.rejects(
      email.service.sendWelcome({ to: 'jane@example.com', name: 'Jane' }),
      { code: 'SMTP_NOT_CONFIGURED' },
    )
  })
})
