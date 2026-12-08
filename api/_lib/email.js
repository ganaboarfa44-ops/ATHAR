import { waitUntil } from '@vercel/functions'
import nodemailer from 'nodemailer'

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

function renderEmailHtml({ heading, greeting, paragraphs, details }) {
  const paragraphMarkup = paragraphs
    .map((paragraph) => `<p style="margin:0 0 16px;line-height:1.9;color:#344b42">${escapeHtml(paragraph)}</p>`)
    .join('')
  const detailMarkup = details.length
    ? `<table role="presentation" dir="rtl" style="width:100%;border-collapse:collapse;margin:20px 0">
        ${details.map(({ label, value }) => `
          <tr>
            <th align="right" style="padding:10px;border-bottom:1px solid #e4eee8;color:#557066;font-weight:600">${escapeHtml(label)}</th>
            <td align="right" style="padding:10px;border-bottom:1px solid #e4eee8;color:#173c30;font-weight:700">${escapeHtml(value)}</td>
          </tr>`).join('')}
      </table>`
    : ''

  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      @media only screen and (max-width: 600px) {
        .email-shell { width:100% !important; }
        .email-card { padding:24px 18px !important; }
      }
    </style>
  </head>
  <body dir="rtl" style="margin:0;padding:24px 12px;background:#f2f7f3;font-family:Arial,Tahoma,sans-serif;direction:rtl">
    <table role="presentation" class="email-shell" dir="rtl" align="center" style="width:100%;max-width:600px;margin:0 auto;border-collapse:separate;border-spacing:0">
      <tr>
        <td style="padding:22px 24px;background:#176b50;border-radius:16px 16px 0 0;text-align:right">
          <div style="font-size:30px;font-weight:800;letter-spacing:1px;color:#fff">أثر</div>
          <div style="margin-top:5px;font-size:13px;color:#e5f4eb">منصة المبادرات المجتمعية والتطوعية</div>
        </td>
      </tr>
      <tr>
        <td class="email-card" style="padding:32px 28px;background:#fff;border:1px solid #e3eee7;border-top:0;border-radius:0 0 16px 16px">
          <h1 style="margin:0 0 20px;font-size:24px;line-height:1.5;color:#164b39">${escapeHtml(heading)}</h1>
          <p style="margin:0 0 16px;line-height:1.9;color:#173c30">${escapeHtml(greeting)}</p>
          ${paragraphMarkup}
          ${detailMarkup}
          <p style="margin:24px 0 0;line-height:1.8;color:#557066">مع خالص التقدير،<br><strong style="color:#176b50">فريق أثر</strong></p>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

function formatEventDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const parsed = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) return null
  return new Intl.DateTimeFormat('ar-EG', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(parsed)
}

export function createEmailService({
  env = process.env,
  createTransport = nodemailer.createTransport,
} = {}) {
  let transport
  let transportUser
  let transportPass

  function getTransport() {
    const user = env.SMTP_USER?.trim()
    const pass = typeof env.SMTP_PASS === 'string'
      ? env.SMTP_PASS.replace(/\s/g, '')
      : ''
    if (!user || !pass) {
      const error = new Error('SMTP_USER and SMTP_PASS must be configured')
      error.code = 'SMTP_NOT_CONFIGURED'
      throw error
    }

    if (!transport || user !== transportUser || pass !== transportPass) {
      transport = createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: { user, pass },
        connectionTimeout: 5_000,
        greetingTimeout: 5_000,
        socketTimeout: 8_000,
      })
      transportUser = user
      transportPass = pass
    }
    return { transport, user }
  }

  async function send({ to, subject, heading, greeting, paragraphs, details = [] }) {
    const { transport: smtp, user } = getTransport()
    const text = [
      heading,
      '',
      greeting,
      ...paragraphs,
      ...details.map(({ label, value }) => `${label}: ${value}`),
      '',
      'مع خالص التقدير،',
      'فريق أثر',
    ].join('\n')
    return smtp.sendMail({
      from: `"أثر" <${user}>`,
      to,
      subject,
      text,
      html: renderEmailHtml({ heading, greeting, paragraphs, details }),
    })
  }

  return {
    sendWelcome({ to, name }) {
      return send({
        to,
        subject: 'أهلًا بك في منصة أثر',
        heading: 'مرحبًا بك في أثر',
        greeting: `مرحبًا ${name}،`,
        paragraphs: [
          'تم إنشاء حسابك بنجاح على منصة أثر.',
          'استكشف المبادرات البيئية والمجتمعية، واختر فرصة المشاركة التي تناسبك. يسعدنا أن تكون جزءًا من أثر إيجابي في مجتمعك.',
        ],
      })
    },
    sendParticipationConfirmation({ to, name, initiative }) {
      const title = initiative.title?.ar ?? initiative.title?.en ?? 'مبادرة أثر'
      const details = [
        { label: 'اسم المشارك', value: name },
        { label: 'اسم المبادرة', value: title },
      ]
      const eventDate = formatEventDate(initiative.date)
      if (eventDate) details.push({ label: 'موعد المبادرة', value: eventDate })
      if (Number.isFinite(initiative.durationHours) && initiative.durationHours > 0) {
        details.push({ label: 'مدة المبادرة', value: `${initiative.durationHours} ساعة` })
      }
      if (initiative.governorate) {
        details.push({ label: 'المحافظة', value: initiative.governorate })
      }

      return send({
        to,
        subject: `تأكيد مشاركتك في ${title}`,
        heading: 'تم تأكيد مشاركتك',
        greeting: `مرحبًا ${name}،`,
        paragraphs: [
          'شكرًا لمشاركتك. تم تسجيل انضمامك إلى المبادرة بنجاح.',
          'نتطلع إلى مشاركتك ومساهمتك في إنجاح المبادرة. احتفظ بهذا البريد كتأكيد لتسجيلك.',
        ],
        details,
      })
    },
  }
}

const emailService = createEmailService()

export const sendWelcomeEmail = (details) => emailService.sendWelcome(details)
export const sendParticipationConfirmationEmail = (details) =>
  emailService.sendParticipationConfirmation(details)

export function scheduleEmail(task, label) {
  const delivery = Promise.resolve()
    .then(task)
    .catch((error) => {
      console.error(`Transactional ${label} email failed`, error.code ?? error.name)
    })

  try {
    waitUntil(delivery)
  } catch (error) {
    console.warn('Background email scheduling is unavailable; continuing in process', error.code ?? error.name)
    void delivery
  }
}
