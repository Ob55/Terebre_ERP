// Transactional email: SMTP (e.g. Google Workspace) when SMTP_* is set, otherwise Resend.
import nodemailer, { type Transporter } from 'nodemailer'

const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
export const emailConfigured = () => smtpConfigured() || Boolean(process.env.RESEND_API_KEY)

let transport: Transporter | null = null
function smtp() {
  const port = Number(process.env.SMTP_PORT || 587)
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 587 upgrades with STARTTLS
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  return transport
}

export type Attachment = { filename: string; content: Buffer }

export async function sendEmail(to: string, subject: string, text: string, html?: string, attachments: Attachment[] = [], replyTo?: string): Promise<string> {
  if (smtpConfigured()) {
    // Always the public sender (noreply@…), never the mailbox that signs in to the SMTP server.
    const from = process.env.SMTP_FROM || process.env.EMAIL_FROM
    if (!from) throw new Error('Set SMTP_FROM (e.g. Terebra Agri Services <noreply@terebra.africa>).')
    const info = await smtp().sendMail({ from, to, subject, text, html, attachments, replyTo })
    return info.messageId
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html, ...(replyTo && { reply_to: replyTo }),
      ...(attachments.length && { attachments: attachments.map((a) => ({ filename: a.filename, content: a.content.toString('base64') })) }) }),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.message ?? `HTTP ${res.status}`)
  return json.id as string
}
