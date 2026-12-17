// Sets hosted Supabase Auth to the live domain: Site URL, allowed redirects, and the invite/recovery emails.
// Needs SUPABASE_ACCESS_TOKEN (a personal access token) in .env.local:
//   node --env-file=.env.local scripts/push-auth-config.mjs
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
// Custom email templates need a custom SMTP provider on the free plan: pass --templates once one is set up.
if (process.argv.includes('--templates')) Object.assign(body, {
  mailer_subjects_invite: "You're invited to Terebra ERP",
  mailer_templates_invite_content: readFileSync('supabase/templates/invite.html', 'utf8'),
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
console.log('Auth settings updated: site_url =', out.site_url, '| redirects =', out.uri_allow_list)
