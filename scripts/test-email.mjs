// Send one test email through the SMTP settings in .env.local.
//   node --env-file=.env.local scripts/test-email.mjs you@example.com
import nodemailer from 'nodemailer'

const to = process.argv[2]
if (!to) { console.error('Usage: node --env-file=.env.local scripts/test-email.mjs <to>'); process.exit(1) }
for (const k of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']) if (!process.env[k]) { console.error(`${k} is empty in .env.local`); process.exit(1) }

const port = Number(process.env.SMTP_PORT || 587)
const t = nodemailer.createTransport({
  host: process.env.SMTP_HOST, port, secure: port === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
})
await t.verify()
const info = await t.sendMail({
  from: process.env.SMTP_FROM || process.env.SMTP_USER,
  to,
  subject: 'Terebra ERP: test email',
  text: `This is a test from Terebra ERP, sent ${new Date().toISOString()} through ${process.env.SMTP_HOST}. If you can read this, email works.`,
})
console.log('Sent:', info.messageId, '| accepted:', info.accepted.join(', '), '| rejected:', info.rejected.join(', ') || 'none')
