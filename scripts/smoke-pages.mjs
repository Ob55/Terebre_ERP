// Signs in as each demo user, then requests pages with that session's cookies
// and prints where each lands. Run with the dev server on :3010.
import { createServerClient } from '@supabase/ssr'

const BASE = process.env.BASE_URL ?? 'http://localhost:3010'
const PAGES = ['/dashboard', '/users', '/settings', '/settings/mpesa', '/audit', '/notifications', '/supplier']
const STAFF_PAGES = ['/payments', '/payments?tab=unmatched', '/products', '/custom-mixes', '/customers', '/sales-orders', '/invoices', '/invoices?status=all', '/credit-notes']
const EXPECT = {
  admin:    { '/dashboard': 200, '/users': 200, '/settings': 200, '/settings/mpesa': 200, '/audit': 200, '/notifications': 200, '/supplier': '/dashboard' },
  lead:     { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/settings/mpesa': '/dashboard', '/audit': 200, '/notifications': 200, '/supplier': '/dashboard' },
  viewer:   { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/settings/mpesa': '/dashboard', '/audit': '/dashboard', '/notifications': 200, '/supplier': '/dashboard' },
  supplier: { '/dashboard': '/supplier', '/users': '/supplier', '/settings': '/supplier', '/settings/mpesa': '/supplier', '/audit': '/supplier', '/notifications': '/supplier', '/supplier': 200 },
  anon:     Object.fromEntries(PAGES.map((p) => [p, '/login'])),
}
let failures = 0

async function cookiesFor(role) {
  if (role === 'anon') return ''
  const jar = new Map()
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  })
  const { error } = await sb.auth.signInWithPassword({ email: `${role}@terebra.local`, password: 'Terebra123!' })
  if (error) throw error
  return [...jar].map(([n, v]) => `${n}=${v}`).join('; ')
}

for (const role of Object.keys(EXPECT)) {
  const cookie = await cookiesFor(role)
  for (const page of PAGES) {
    const res = await fetch(BASE + page, { headers: { cookie }, redirect: 'manual' })
    let got = res.status
    if (got >= 300 && got < 400) got = new URL(res.headers.get('location'), BASE).pathname
    // Server-component redirect() renders 200 with a meta refresh in dev for RSC; follow the body hint too.
    if (got === 200) {
      const body = await res.text()
      const m = body.match(/NEXT_REDIRECT;[a-z]+;([^;"]+);/)
      if (m) got = m[1]
      else if (/Application error|Unhandled Runtime Error/.test(body)) got = 'ERROR'
    }
    const ok = got === EXPECT[role][page]
    if (!ok) failures++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${role.padEnd(8)} ${page.padEnd(15)} -> ${got}${ok ? '' : `  (expected ${EXPECT[role][page]})`}`)
  }
}
// Sell pages: staff 200, supplier bounced. Detail pages for the first record of each.
import { createClient } from '@supabase/supabase-js'
import { createHmac } from 'node:crypto'
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const first = async (t) => (await svc.from(t).select('id').limit(1).single()).data?.id
const inv = await first('invoices')
const details = [`/products/${await first('products')}`, `/customers/${await first('customers')}`, `/custom-mixes/${await first('custom_mixes')}`,
  `/sales-orders/${await first('sales_orders')}`, `/invoices/${inv}`, `/payments/${await first('payments')}`, '/payments/new', '/sales-orders/new', '/customers/new', '/custom-mixes/new', '/products/new']
const expectSell = { admin: 200, lead: 200, viewer: 200, supplier: '/supplier' }
for (const role of Object.keys(expectSell)) {
  const cookie = await cookiesFor(role)
  for (const page of [...STAFF_PAGES, ...details]) {
    let want = expectSell[role]
    if (role === 'viewer' && page.endsWith('/new')) want = '/dashboard'
    if (role === 'lead' && page === '/products/new') want = '/dashboard'
    const res = await fetch(BASE + page, { headers: { cookie }, redirect: 'manual' })
    let got = res.status
    if (got >= 300 && got < 400) got = new URL(res.headers.get('location'), BASE).pathname
    if (got === 200) {
      const body = await res.text()
      const m = body.match(/NEXT_REDIRECT;[a-z]+;([^;"]+);/)
      if (m) got = m[1]
    }
    const ok = got === want
    if (!ok) failures++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${role.padEnd(8)} ${page.slice(0, 40).padEnd(40)} -> ${got}${ok ? '' : `  (expected ${want})`}`)
  }
}
// PDFs
{
  const cookie = await cookiesFor('lead')
  const r = await fetch(`${BASE}/api/invoices/${inv}/pdf`, { headers: { cookie } })
  const buf = Buffer.from(await r.arrayBuffer())
  const ok = r.status === 200 && buf.subarray(0, 5).toString() === '%PDF-'
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  invoice PDF for staff (${buf.length} bytes)`)
  const anon = await fetch(`${BASE}/api/invoices/${inv}/pdf`, { redirect: 'manual' })
  const ok2 = anon.status !== 200
  if (!ok2) failures++
  console.log(`${ok2 ? 'PASS' : 'FAIL'}  invoice PDF blocked without login (${anon.status})`)
  const payload = `inv.${inv}`
  const sig = createHmac('sha256', process.env.LINK_SECRET).update(payload).digest('base64url').slice(0, 22)
  const pub = await fetch(`${BASE}/i/${payload}.${sig}`)
  const pb = Buffer.from(await pub.arrayBuffer())
  const ok3 = pub.status === 200 && pb.subarray(0, 5).toString() === '%PDF-'
  if (!ok3) failures++
  console.log(`${ok3 ? 'PASS' : 'FAIL'}  public signed invoice link works without login`)
  const bad = await fetch(`${BASE}/i/${payload}.AAAAAAAAAAAAAAAAAAAAAA`)
  const ok4 = bad.status === 404
  if (!ok4) failures++
  console.log(`${ok4 ? 'PASS' : 'FAIL'}  tampered link is refused (${bad.status})`)
  const cust = await first('customers')
  const st = await fetch(`${BASE}/api/customers/${cust}/statement?from=2026-01-01&to=2026-12-31`, { headers: { cookie } })
  const sb = Buffer.from(await st.arrayBuffer())
  const ok5 = st.status === 200 && sb.subarray(0, 5).toString() === '%PDF-'
  if (!ok5) failures++
  console.log(`${ok5 ? 'PASS' : 'FAIL'}  customer statement PDF`)
}
console.log(failures ? `\n${failures} failed` : '\nAll page checks passed')
process.exit(failures ? 1 : 0)
