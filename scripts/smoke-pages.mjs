// Signs in as each demo user, then requests pages with that session's cookies
// and prints where each lands. Run with the dev server on :3010.
import { createServerClient } from '@supabase/ssr'

const BASE = process.env.BASE_URL ?? 'http://localhost:3010'
const PAGES = ['/dashboard', '/users', '/settings', '/settings/mpesa', '/audit', '/notifications', '/supplier', '/patient-conditions', '/portal', '/portal/health', '/portal/shop', '/portal/start', '/portal/plan', '/portal/formula', '/portal/deliveries']
const STAFF_PAGES = ['/payments', '/payments?tab=unmatched', '/payments?tab=website', '/products', '/custom-mixes', '/customers', '/sales-orders', '/invoices', '/invoices?status=all', '/credit-notes']
const EXPECT = {
  admin:    { '/dashboard': 200, '/users': 200, '/settings': 200, '/settings/mpesa': 200, '/audit': 200, '/notifications': 200, '/supplier': '/dashboard', '/patient-conditions': 200, '/portal': '/dashboard', '/portal/health': '/dashboard', '/portal/shop': '/dashboard', '/portal/start': '/dashboard', '/portal/plan': '/dashboard', '/portal/formula': '/dashboard', '/portal/deliveries': '/dashboard' },
  lead:     { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/settings/mpesa': '/dashboard', '/audit': 200, '/notifications': 200, '/supplier': '/dashboard', '/patient-conditions': 200, '/portal': '/dashboard', '/portal/health': '/dashboard', '/portal/shop': '/dashboard', '/portal/start': '/dashboard', '/portal/plan': '/dashboard', '/portal/formula': '/dashboard', '/portal/deliveries': '/dashboard' },
  viewer:   { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/settings/mpesa': '/dashboard', '/audit': '/dashboard', '/notifications': 200, '/supplier': '/dashboard', '/patient-conditions': '/dashboard', '/portal': '/dashboard', '/portal/health': '/dashboard', '/portal/shop': '/dashboard', '/portal/start': '/dashboard', '/portal/plan': '/dashboard', '/portal/formula': '/dashboard', '/portal/deliveries': '/dashboard' },
  supplier: { '/dashboard': '/supplier', '/users': '/supplier', '/settings': '/supplier', '/settings/mpesa': '/supplier', '/audit': '/supplier', '/notifications': '/supplier', '/supplier': 200, '/patient-conditions': '/supplier', '/portal': '/dashboard', '/portal/health': '/dashboard', '/portal/shop': '/dashboard', '/portal/start': '/dashboard', '/portal/plan': '/dashboard', '/portal/formula': '/dashboard', '/portal/deliveries': '/dashboard' },
  patient:  { ...Object.fromEntries(PAGES.map((p) => [p, '/portal'])), '/portal/health': 200, '/portal': 200, '/portal/shop': 200, '/portal/start': 200, '/portal/plan': 200, '/portal/formula': 200, '/portal/deliveries': 200 },
  doctor:   { '/dashboard': 200, '/users': '/dashboard', '/settings': '/dashboard', '/settings/mpesa': '/dashboard', '/audit': '/dashboard', '/notifications': '/dashboard', '/supplier': '/dashboard', '/patient-conditions': 200, '/portal': '/dashboard', '/portal/health': '/dashboard', '/portal/shop': '/dashboard', '/portal/start': '/dashboard', '/portal/plan': '/dashboard', '/portal/formula': '/dashboard', '/portal/deliveries': '/dashboard' },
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

// A new patient is sent to the onboarding page, which must open (it once redirected to itself forever).
{
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  if (!/127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL)) throw new Error('Refusing to run against a non-local database')
  const { data: p } = await db.from('profiles').select('customer_id').eq('email', 'patient@terebra.local').single()
  const onboarded = (at) => db.from('customers').update({ onboarded_at: at }).eq('id', p.customer_id)
  await onboarded(null)
  const cookie = await cookiesFor('patient')
  for (const [page, want] of [['/portal', '/portal/onboarding'], ['/portal/onboarding', 200]]) {
    const res = await fetch(BASE + page, { headers: { cookie }, redirect: 'manual' })
    const moved = (await res.text()).match(/NEXT_REDIRECT;[a-z]+;([^;"]+);/)?.[1]
    const got = res.status >= 300 && res.status < 400 ? new URL(res.headers.get('location'), BASE).pathname : moved ?? res.status
    if (got !== want) failures++
    console.log(`${got === want ? 'PASS' : 'FAIL'}  new patient ${page} -> ${got}${got === want ? '' : `  (expected ${want})`}`)
  }
  await onboarded(new Date().toISOString())
}

await Promise.all(Object.keys(EXPECT).map(async (role) => {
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
}))
// Sell pages: staff 200, supplier bounced. Detail pages for the first record of each.
import { createClient } from '@supabase/supabase-js'
import { createHmac } from 'node:crypto'
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const first = async (t) => (await svc.from(t).select('id').limit(1).single()).data?.id
const inv = await first('invoices')
const details = [`/products/${await first('products')}`, `/customers/${await first('customers')}`, `/custom-mixes/${await first('custom_mixes')}`,
  `/sales-orders/${await first('sales_orders')}`, `/invoices/${inv}`, `/payments/${await first('payments')}`, '/payments/new', '/sales-orders/new', '/customers/new', '/custom-mixes/new', '/products/new']
const expectSell = { admin: 200, lead: 200, viewer: 200, supplier: '/supplier', doctor: '/dashboard', patient: '/portal' }
await Promise.all(Object.keys(expectSell).map(async (role) => {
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
}))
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
// Buy, stock, reports (Milestones 4 and 5)
{
  const GITHAE = '11111111-1111-1111-1111-111111111111'
  const ownPo = (await svc.from('purchase_orders').select('id').eq('supplier_id', GITHAE).neq('status', 'draft').limit(1).single()).data?.id
  const otherPo = (await svc.from('purchase_orders').select('id').neq('supplier_id', GITHAE).neq('status', 'draft').limit(1).single()).data?.id
  const read = ['/suppliers', '/purchase-orders', '/purchase-orders?tab=all', '/grn', '/supplier-invoices', '/supplier-invoices?tab=all', '/supplier-invoices?tab=void',
    '/inventory', '/inventory?tab=ledger', '/reports', '/reports?tab=payables', '/reports?tab=sales', '/reports?tab=collections',
    `/suppliers/${GITHAE}`, `/purchase-orders/${ownPo}`, `/grn/${await first('goods_received')}`, `/supplier-invoices/${await first('supplier_invoices')}`]
  const write = ['/suppliers/new', '/purchase-orders/new', '/grn/new', `/grn/new?po=${ownPo}`]
  const adminOnly = ['/settings/import', '/supplier-invoices/new', `/supplier-invoices/new?po=${ownPo}`]
  const want = (role, page) => {
    if (page.startsWith('/supplier/')) return role === 'supplier' ? 200 : '/dashboard'
    if (role === 'supplier') return '/supplier'
    if (adminOnly.includes(page)) return role === 'admin' ? 200 : '/dashboard'
    if (write.includes(page)) return role === 'viewer' ? '/dashboard' : 200
    return 200
  }
  await Promise.all(['admin', 'lead', 'viewer', 'supplier'].map(async (role) => {
    const cookie = await cookiesFor(role)
    for (const page of [...read, ...write, ...adminOnly, `/supplier/po/${ownPo}`]) {
      const res = await fetch(BASE + page, { headers: { cookie }, redirect: 'manual' })
      let got = res.status
      if (got >= 300 && got < 400) got = new URL(res.headers.get('location'), BASE).pathname
      if (got === 200) {
        const body = await res.text()
        const m = body.match(/NEXT_REDIRECT;[a-z]+;([^;"]+);/)
        if (m) got = m[1]
        else if (/Application error|Unhandled Runtime Error/.test(body)) got = 'ERROR'
      }
      const w = want(role, page)
      const ok = got === w
      if (!ok) failures++
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${role.padEnd(8)} ${page.slice(0, 40).padEnd(40)} -> ${got}${ok ? '' : `  (expected ${w})`}`)
    }
  }))
  const pdf = async (role, id) => {
    const r = await fetch(`${BASE}/api/purchase-orders/${id}/pdf`, { headers: { cookie: await cookiesFor(role) } })
    const b = Buffer.from(await r.arrayBuffer())
    return r.status === 200 && b.subarray(0, 5).toString() === '%PDF-' ? 'pdf' : r.status
  }
  for (const [name, got, w] of [
    ['PO PDF for staff', await pdf('lead', ownPo), 'pdf'],
    ['PO PDF for its supplier', await pdf('supplier', ownPo), 'pdf'],
    ['PO PDF hidden from another supplier', await pdf('supplier', otherPo), 404],
  ]) {
    const ok = got === w
    if (!ok) failures++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} -> ${got}`)
  }
  // With a loading skeleton the status is already sent as 200, so check for the not-found page and no PO data.
  const res = await fetch(`${BASE}/supplier/po/${otherPo}`, { headers: { cookie: await cookiesFor('supplier') } })
  const body = await res.text()
  const { data: otherNo } = await svc.from('purchase_orders').select('po_no').eq('id', otherPo).single()
  const ok = /could not be found|404/.test(body) && !body.includes(otherNo.po_no)
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  supplier portal shows not-found for another supplier's PO (status ${res.status})`)
}
console.log(failures ? `\n${failures} failed` : '\nAll page checks passed')
process.exit(failures ? 1 : 0)
