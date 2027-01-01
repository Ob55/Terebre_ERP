// Developers only: the live M-Pesa keys and the Paybill connection. Nothing in the ERP can do this.
//   node scripts/mpesa-live.mjs keys      store the live keys from .env.local (PRODUCTION DETAILS) in Supabase Vault
//   node scripts/mpesa-live.mjs token     make a new callback token, store it in Vault and on Vercel (then deploy)
//   node scripts/mpesa-live.mjs connect   register the callback addresses with Safaricom. Once per Paybill!
// SQL goes through psql in the local Supabase container, to the live session pooler. Values are never printed.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/)).filter(Boolean)
  .map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]))
const SITE = 'https://erp-system.terebra.africa'
const die = (m) => { console.error(m); process.exit(1) }
const lit = (s) => `'${String(s).replaceAll("'", "''")}'`

function sql(text) {
  const r = spawnSync('docker', ['exec', '-i', '-e', 'PGPASSWORD', 'supabase_db_terebra-erp', 'psql', '-h', 'aws-1-eu-central-1.pooler.supabase.com', '-p', '5432',
    '-U', `postgres.${env.SUPABASE_PROJECT_REF}`, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'],
  { input: text, encoding: 'utf8', timeout: 45_000, env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD } })
  if (r.status !== 0) die(`The database refused it: ${(r.stderr || 'timed out').split('\n').find((l) => l.includes('ERROR') || l.includes('FATAL')) ?? 'no reason given'}`.slice(0, 200))
  return r.stdout.trim()
}
const put = (name, value) => `select case when exists (select 1 from vault.secrets where name = ${lit(name)})
  then (select vault.update_secret(id, ${lit(value)}) is null from vault.secrets where name = ${lit(name)})
  else vault.create_secret(${lit(value)}, ${lit(name)}) is null end;`
const get = (name) => sql(`select decrypted_secret from vault.decrypted_secrets where name = ${lit(name)};`)

const what = process.argv[2]
if (what === 'keys') {
  const k = { mpesa_consumer_key: env.CUSTOMER_KEY, mpesa_consumer_secret: env.CUSTOMER_SECRET, mpesa_passkey: env.PASSKEY }
  if (Object.values(k).some((v) => !v)) die('CUSTOMER_KEY, CUSTOMER_SECRET and PASSKEY must be in .env.local.')
  sql(Object.entries(k).map(([n, v]) => put(n, v)).join('\n'))
  for (const [n, v] of Object.entries(k)) console.log(n, get(n) === v ? 'stored' : 'NOT STORED')
} else if (what === 'token') {
  const on = sql('select paybill_auto_at from public.settings where id = 1;')
  if (on) die('The Paybill is already connected with the current token. Changing it would stop payments arriving.')
  const token = randomBytes(24).toString('hex')
  sql(put('mpesa_callback_token', token))
  const r = spawnSync('vercel', ['env', 'add', 'MPESA_CALLBACK_TOKEN', 'production', '--force', '--sensitive'], { input: token, encoding: 'utf8', timeout: 45_000 })
  if (r.status !== 0) die('Stored in Vault, but Vercel did not accept it. Run this again.')
  console.log('New callback token set. Deploy before connecting.')
} else if (what === 'connect') {
  const [paybill, on] = sql('select paybill_no, coalesce(paybill_auto_at::text, \'\') from public.settings where id = 1;').split('|')
  if (on) die(`Paybill ${paybill} is already connected (${on}).`)
  const token = get('mpesa_callback_token'), key = get('mpesa_consumer_key'), secret = get('mpesa_consumer_secret')
  if (!token || !key || !secret) die('Run "keys" and "token" first.')
  const url = (kind) => `${SITE}/api/pay/c2b/${kind}/${token}`
  const post = (u, body, headers = {}) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) })
  // The live site must already accept this token: Safaricom takes the address only once.
  for (const kind of ['validation', 'confirmation']) if ((await post(url(kind), {})).status !== 200) die(`The live site does not accept the token yet (${kind}). Deploy first. Nothing was sent to Safaricom.`)
  const auth = await (await fetch('https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
    { headers: { authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` }, signal: AbortSignal.timeout(25_000) })).json()
  if (!auth.access_token) die('Safaricom did not accept the key and secret.')
  const res = await post('https://api.safaricom.co.ke/mpesa/c2b/v2/registerurl',
    { ShortCode: paybill, ResponseType: 'Completed', ConfirmationURL: url('confirmation'), ValidationURL: url('validation') }, { authorization: `Bearer ${auth.access_token}` })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !['0', '00000000'].includes(String(json.ResponseCode))) die(`Safaricom said: ${json.errorMessage ?? json.ResponseDescription ?? `HTTP ${res.status}`} (${json.errorCode ?? json.ResponseCode ?? ''})`)
  sql('update public.settings set paybill_auto_at = now() where id = 1;')
  console.log(`Paybill ${paybill} is connected: ${json.ResponseDescription}`)
} else die('Use: keys, token or connect.')
