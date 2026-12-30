// Sets hosted Supabase Auth to the live domain: Site URL, allowed redirects, and the invite/recovery/sign-up code emails.
// Needs SUPABASE_ACCESS_TOKEN (a personal access token) in .env.local:
//   node --env-file=.env.local scripts/push-auth-config.mjs [--smtp] [--templates]
import { readFileSync } from 'node:fs'

const ref = process.env.SUPABASE_PROJECT_REF
const token = process.env.SUPABASE_ACCESS_TOKEN
const site = 'https://erp-system.terebra.africa'
if (!token) {
  console.error('SUPABASE_ACCESS_TOKEN is empty. Create one at https://supabase.com/dashboard/account/tokens and add it to .env.local.')
  process.exit(1)
}

const body = {
  site_url: site,
  uri_allow_list: [`${site}/**`, 'http://localhost:3010/**'].join(','),
}
// --smtp: send Supabase's login emails (invites, password resets) through the SMTP_* settings in .env.local.
if (process.argv.includes('--smtp')) {
  for (const k of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']) if (!process.env[k]) { console.error(`${k} is empty in .env.local`); process.exit(1) }
  const from = process.env.SMTP_FROM
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  Object.assign(body, {
    smtp_host: process.env.SMTP_HOST,
    smtp_port: String(process.env.SMTP_PORT || 587),
    smtp_user: process.env.SMTP_USER,
    smtp_pass: process.env.SMTP_PASS,
    smtp_admin_email: m ? m[2] : from,
    smtp_sender_name: m ? m[1] || 'Terebra ERP' : 'Terebra ERP',
    rate_limit_email_sent: 30, // per hour; the built-in mailer allows only 2
  })
}
// Custom email templates need a custom SMTP provider on the free plan: pass --templates once one is set up.
if (process.argv.includes('--templates')) Object.assign(body, {
  mailer_subjects_invite: "You're invited to Terebra ERP",
  mailer_templates_invite_content: readFileSync('supabase/templates/invite.html', 'utf8'),
  // Patient sign-up: the email must be confirmed with a 6-digit code.
  disable_signup: false,
  mailer_autoconfirm: false,
  mailer_otp_length: 6,
  mailer_otp_exp: 3600,
  mailer_subjects_confirmation: 'Your Terebra confirmation code',
  mailer_templates_confirmation_content: readFileSync('supabase/templates/confirmation.html', 'utf8'),
  mailer_subjects_recovery: 'Reset your Terebra ERP password',
  mailer_templates_recovery_content: readFileSync('supabase/templates/recovery.html', 'utf8'),
})

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})
const out = await res.json().catch(() => ({}))
if (!res.ok) {
  console.error('Failed:', res.status, out.message ?? JSON.stringify(out).slice(0, 200))
  process.exit(1)
}
console.log('Auth settings updated: site_url =', out.site_url, '| redirects =', out.uri_allow_list, '| smtp =', out.smtp_host ? `${out.smtp_host}:${out.smtp_port} as ${out.smtp_admin_email}` : 'built-in')
