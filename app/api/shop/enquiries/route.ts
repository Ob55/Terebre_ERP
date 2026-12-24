import { createAdminClient } from '@/lib/supabase/admin'
import { notify } from '@/lib/notify'
import { preflight, reply } from '@/lib/shop/http'

export const OPTIONS = preflight

const INBOX = () => process.env.ENQUIRIES_TO || 'info@terebra.africa'
const MAX_PER_HOUR = 40   // across all visitors: enough for real enquiries, and it caps a flood
const FIELDS = [
  ['enquiry_type', 'About', 80], ['name', 'Name', 100], ['organisation', 'Organisation', 150], ['email', 'Email', 200],
  ['phone', 'Phone', 40], ['service', 'Wants to discuss', 150], ['location', 'Location', 150], ['message', 'Message', 4000],
] as const
type Key = (typeof FIELDS)[number][0]

// The contact and consultation forms on terebra.africa: email the team and alert staff.
export async function POST(req: Request) {
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return reply(req, { error: 'invalid' }, 400) }
  const v = {} as Record<Key, string>
  for (const [k, , max] of FIELDS) {
    const t = typeof b?.[k] === 'string' ? (b[k] as string).trim().slice(0, max) : ''
    v[k] = k === 'message' ? t : t.replace(/\s+/g, ' ')
  }
  if (v.name.length < 2 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(v.email)) return reply(req, { error: 'invalid' }, 422)

  const db = createAdminClient()
  const { count } = await db.from('notification_outbox').select('id', { count: 'exact', head: true })
    .eq('template', 'website_enquiry').gt('created_at', new Date(Date.now() - 3600_000).toISOString())
  if ((count ?? 0) >= MAX_PER_HOUR) return reply(req, { error: 'busy' }, 429)

  const body = FIELDS.filter(([k]) => v[k]).map(([k, label]) => (k === 'message' ? `\n${v[k]}` : `${label}: ${v[k]}`)).join('\n')
  const sent = await notify({ channel: 'email', to: INBOX(), replyTo: v.email, subject: `Website enquiry from ${v.name}`, body, template: 'website_enquiry' })
  const { error } = await db.rpc('notify_staff', {
    p_title: `Website enquiry from ${v.name}`, p_body: `${v.email} ${v.phone}\n${v.message || v.service}`.slice(0, 600), p_link: null,
  })
  if (error) console.error('[enquiry] staff alert failed', error.message)
  // Only claim success if somebody will actually see it.
  return sent.status === 'failed' && error ? reply(req, { error: 'server' }, 502) : reply(req, { ok: true })
}
