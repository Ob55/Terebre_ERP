// Customer sign-up against the LOCAL stack: it must never give or change staff access.
import { createClient } from '@supabase/supabase-js'
const BASE = process.env.BASE_URL ?? 'http://localhost:3010', URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!/127\.0\.0\.1|localhost/.test(URL_)) throw new Error('Refusing to run against a non-local database')
const opt = { auth: { persistSession: false } }
const db = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, opt)
let failures = 0
const check = (n, ok, d) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d !== undefined ? `  -> ${JSON.stringify(d)}` : ''}`); if (!ok) failures++ }
const made = [], customers = []
const profile = async (id) => (await db.from('profiles').select('role, active, customer_id').eq('id', id).single()).data
const register = (body) => fetch(`${BASE}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const signUp = async (phone = '0798' + String(Date.now()).slice(-6)) => {
  const sb = createClient(URL_, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, opt)
  // Public sign-up is off in the local config. The admin API makes the same row: name and phone, no role.
  const email = `signup-${crypto.randomUUID()}@terebra.local`, password = 'Terebra123!'
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'New Customer', phone, app_role: 'admin' } })
  if (error) throw error
  await sb.auth.signInWithPassword({ email, password })
  made.push(data.user.id); return { id: data.user.id, sb }
}
try {
  const a = await signUp(), pa = await profile(a.id)
  check('a new sign-up has no staff access', pa.active === false && pa.role === 'viewer', pa)
  const rows = await a.sb.from('customers').select('id').limit(5)
  check('it cannot read customers', (rows.data ?? []).length === 0, rows.data)
  const r1 = await register({ userId: a.id, fullName: 'Injected', email: 'victim@terebra.local' }), pa2 = await profile(a.id)
  if (pa2.customer_id) customers.push(pa2.customer_id)
  const c = (await db.from('customers').select('full_name, email').eq('id', pa2.customer_id).single()).data
  check('registration makes it an active customer', r1.status === 200 && pa2.role === 'customer' && pa2.active, pa2)
  check('details come from the account, not the request', c?.full_name === 'New Customer' && c.email.startsWith('signup-'), c)
  const own = await a.sb.from('customers').select('id')
  check('the customer sees only their own record', own.data?.length === 1 && own.data[0].id === pa2.customer_id, own.data)
  check('registering twice is refused', (await register({ userId: a.id })).status === 400 && (await profile(a.id)).customer_id === pa2.customer_id)

  for (const role of ['admin', 'lead', 'viewer', 'supplier']) {
    const { data } = await db.from('profiles').select('id, role, active, customer_id').eq('email', `${role}@terebra.local`).single()
    const res = await register({ userId: data.id, fullName: 'Attacker', phone: '0796000001', email: 'x@terebra.local' }), now = await profile(data.id)
    check(`an outsider cannot change the ${role} account`, res.status === 400 && now.role === data.role && now.active === data.active && !now.customer_id, now)
  }
  const invited = (await db.auth.admin.inviteUserByEmail(`invite-${crypto.randomUUID()}@terebra.local`)).data.user; made.push(invited.id)
  check('a staff invite cannot be hijacked', (await register({ userId: invited.id })).status === 400)
  check('unknown ids and empty requests are refused', (await register({ userId: crypto.randomUUID() })).status === 400 && (await register({})).status === 400)
  const both = await signUp(), codes = await Promise.all([register({ userId: both.id }), register({ userId: both.id })]).then((x) => x.map((r) => r.status).sort())
  const pb = await profile(both.id); if (pb.customer_id) customers.push(pb.customer_id)
  check('two requests at once: one wins', codes.join() === '200,400', codes)
  const bad = await signUp('12345')
  check('a bad phone number leaves the account switched off', (await register({ userId: bad.id })).status === 400 && (await profile(bad.id)).active === false)
} finally {
  for (const id of made) await db.auth.admin.deleteUser(id)          // only the accounts made above
  if (customers.length) await db.from('customers').delete().in('id', customers)
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll sign-up checks passed')
process.exit(failures ? 1 : 0)
