// Patient sign-up against the LOCAL stack: the emailed code is required, and it must never give or change staff access.
// Needs the test server (npm run dev:test). Codes are read from the local mailbox.
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
const BASE = process.env.BASE_URL ?? 'http://localhost:3010', URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL
const MAIL = process.env.MAIL_URL ?? 'http://127.0.0.1:56334'
if (!/127\.0\.0\.1|localhost/.test(URL_)) throw new Error('Refusing to run against a non-local database')
const db = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
let failures = 0
const check = (n, ok, d) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d !== undefined ? `  -> ${JSON.stringify(d)}` : ''}`); if (!ok) failures++ }
const made = [], PASSWORD = 'Terebra123!'
const profile = async (id) => (await db.from('profiles').select('role, active, customer_id').eq('id', id).single()).data

// A browser: its own cookies, sent along to the app.
function browser() {
  const jar = new Map()
  const sb = createServerClient(URL_, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { cookies: {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
  } })
  const register = (body = {}) => fetch(`${BASE}/api/auth/register`, { method: 'POST',
    headers: { 'content-type': 'application/json', cookie: [...jar].map(([n, v]) => `${n}=${v}`).join('; ') }, body: JSON.stringify(body) })
  return { sb, register }
}
const HEALTH = { conditions: ['Asthma'], other: '', feeling: '  Headache for two weeks ', medication: '' }
const DETAILS = { full_name: 'New Middle Patient', phone: '0798000111', date_of_birth: '1990-05-20', gender: 'female', location: 'Nyeri' }
async function signUp(extra = {}) {
  const b = browser(), email = `signup-${crypto.randomUUID()}@terebra.local`
  const { data, error } = await b.sb.auth.signUp({ email, password: PASSWORD, options: { data: { ...DETAILS, app_role: 'admin', ...extra } } })
  if (error) throw error
  made.push(data.user.id)
  return { ...b, email, id: data.user.id, session: data.session }
}
async function codeFor(email) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()
    if (messages?.length) {
      const m = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json()
      return { code: m.HTML.match(/>\s*(\d{6})\s*</)?.[1], html: m.HTML }
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`No email for ${email}`)
}
async function confirmed(extra) {
  const u = await signUp(extra), { code } = await codeFor(u.email)
  const { error } = await u.sb.auth.verifyOtp({ email: u.email, token: code, type: 'signup' })
  if (error) throw error
  return u
}

try {
  const a = await signUp(), pa = await profile(a.id)
  check('signing up gives no session before the code', a.session === null)
  check('a new sign-up has no access', pa.active === false && pa.role === 'viewer' && !pa.customer_id, pa)
  check('registration is refused before the code', (await a.register({ health: HEALTH, consent: true })).status === 401)
  check('an id in the request proves nothing', (await browser().register({ userId: a.id })).status === 401)
  const { code, html } = await codeFor(a.email)
  check('the email carries a 6-digit code and no medical details', /^\d{6}$/.test(code ?? '') && !/condition/i.test(html), code)
  const wrong = await a.sb.auth.verifyOtp({ email: a.email, token: code === '111111' ? '222222' : '111111', type: 'signup' })
  check('a wrong code is refused', !!wrong.error && !wrong.data.session)
  const early = await a.sb.auth.signInWithPassword({ email: a.email, password: PASSWORD })
  check('signing in before the code is refused', /not confirmed/i.test(early.error?.message ?? ''), early.error?.message)
  check('still no customer record', !(await profile(a.id)).customer_id)

  const ok = await a.sb.auth.verifyOtp({ email: a.email, token: code, type: 'signup' })
  check('the right code signs them in', !!ok.data.session, ok.error?.message)
  check('confirming alone cannot read customers', ((await a.sb.from('customers').select('id').limit(5)).data ?? []).length === 0)
  const res = await a.register({ health: HEALTH, consent: true }), json = await res.json(), done = await profile(a.id)
  check('registration makes an active patient, never staff', res.status === 200 && json.conditionSaved && done.role === 'customer' && done.active, { json, done })
  const c = (await db.from('customers').select('full_name, email, phone, date_of_birth, gender, location').eq('id', done.customer_id).single()).data
  check('every detail is saved', c?.full_name === DETAILS.full_name && c.email === a.email && c.phone === '254798000111' && c.date_of_birth === DETAILS.date_of_birth && c.gender === 'female' && c.location === 'Nyeri', c)
  await a.sb.auth.refreshSession()
  const own = await a.sb.from('patient_conditions').select('conditions, feeling, status')
  check('the patient sees their own condition, waiting', own.data?.length === 1 && own.data[0].feeling === 'Headache for two weeks' && own.data[0].conditions.join() === 'Asthma' && own.data[0].status === 'waiting', own)
  check('the patient sees only their own record', (await a.sb.from('customers').select('id')).data?.length === 1)
  const { data: { user } } = await db.auth.admin.getUserById(a.id)
  check('the condition is not kept in the login account', !JSON.stringify(user.user_metadata).includes('Headache'))
  check('registering twice is refused', (await a.register()).status === 409 && (await profile(a.id)).customer_id === done.customer_id)

  await Promise.all(['admin', 'lead', 'viewer', 'supplier', 'doctor'].map(async (name) => {
    const b = browser(), { data } = await b.sb.auth.signInWithPassword({ email: `${name}@terebra.local`, password: PASSWORD })
    const before = await profile(data.user.id), r = await b.register({ health: HEALTH, consent: true }), now = await profile(data.user.id)
    check(`the ${name} account cannot be turned into a patient`, r.status === 409 && JSON.stringify(now) === JSON.stringify(before), now)
  }))

  const both = await confirmed(), codes = (await Promise.all([both.register(), both.register()])).map((r) => r.status).sort()
  const { count } = await db.from('customers').select('id', { count: 'exact', head: true }).eq('email', both.email)
  check('two requests at once give one patient', codes.join() === '200,409' && count === 1, { codes, count })
  const bad = await Promise.all([{ phone: '12345' }, { date_of_birth: '2990-01-01' }, { date_of_birth: '1990-02-31' }, { gender: 'x' }, { location: ' ' }].map(async (extra) => {
    const u = await confirmed(extra)
    return (await u.register()).status === 400 && (await profile(u.id)).active === false
  }))
  check('bad details leave the account switched off', bad.every(Boolean), bad)
  const noConsent = await confirmed(), nc = await (await noConsent.register({ health: HEALTH })).json()
  check('a condition without consent is not saved', nc.ok && nc.conditionSaved === false, nc)
} finally {
  const ids = (await Promise.all(made.map(profile))).map((p) => p?.customer_id).filter(Boolean)
  for (const id of made) await db.auth.admin.deleteUser(id)          // only the accounts made above
  if (ids.length) await db.from('customers').delete().in('id', ids)
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll sign-up checks passed')
process.exit(failures ? 1 : 0)
