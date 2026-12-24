// Online shop end-to-end against the LOCAL stack, with a fake Safaricom on port 3999.
// Needs `npm run dev:test` running (it points MPESA_BASE_URL at the fake).
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const BASE = process.env.BASE_URL ?? 'http://localhost:3010'
const T = process.env.MPESA_CALLBACK_TOKEN
if (!/127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL)) throw new Error('Refusing to run against a non-local database')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
let failures = 0
const check = (name, ok, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail !== undefined ? `  -> ${JSON.stringify(detail)}` : ''}`); if (!ok) failures++ }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data }

// ---- fake Safaricom
const pushes = []; let queryAnswer = null
const fake = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)) }
    if (req.url.startsWith('/oauth')) return send(200, { access_token: 'x', expires_in: '3599' })
    const body = JSON.parse(b)
    if (req.url.includes('processrequest')) {
      const id = 'ws_CO_' + randomUUID(); pushes.push({ id, ...body })
      return send(200, { ResponseCode: '0', MerchantRequestID: 'm' + id, CheckoutRequestID: id, CustomerMessage: 'ok' })
    }
    return queryAnswer ? send(200, { ResponseCode: '0', ...queryAnswer }) : send(500, { errorMessage: 'The transaction is being processed' })
  })
})
await new Promise((ok, no) => fake.once('error', no).listen(3999, '127.0.0.1', ok))

const call = async (path, body, headers = {}) => {
  const r = await fetch(`${BASE}/api/shop/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body) })
  return { status: r.status, headers: r.headers, body: await r.json() }
}
let seq = Number(String(Date.now()).slice(-6))
const phone = () => '0799' + String(seq++ % 1e6).padStart(6, '0')
const order = (o = {}) => ({ key: randomUUID(), name: 'Shop Test', phone: phone(), email: 'shopper@terebra.local', fulfilment: 'delivery', address: 'Test Road, Nairobi', consent: true, items: [{ slug: 'imara', qty: 1 }], ...o })
const callback = (id, code, receipt, amount) => fetch(`${BASE}/api/pay/stk/callback/${T}`, { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ Body: { stkCallback: { MerchantRequestID: 'm', CheckoutRequestID: id, ResultCode: code, ResultDesc: 'test',
    ...(code === 0 && { CallbackMetadata: { Item: [{ Name: 'Amount', Value: amount }, { Name: 'MpesaReceiptNumber', Value: receipt }] } }) } } }) })
const until = async (fn) => { for (let i = 0; i < 30; i++) { const v = await fn(); if (v) return v; await wait(200) } return null }
const code = () => 'W' + randomUUID().replace(/-/g, '').slice(0, 9).toUpperCase()
const so = async (key) => must(await db.from('sales_orders').select('id, status, source, notes, customer_id, customers(full_name, email), invoices(id, invoice_no, total, status, invoice_lines(description))').eq('web_key', key).single())

// ---- set up: Imara cleared with exactly 6 in stock, Mizani uncleared, Moto cleared with none
const skus = { imara: 'TRB-HT-001-060G-P01', mizani: 'TRB-HT-002-060G-P01', moto: 'TRB-HT-003-060G-P01' }
const COLS = 'id, sku, sell_price, active, sell_online, cleared_for_sale, kebs_permit_ref'
const before = must(await db.from('products').select(COLS).in('sku', Object.values(skus)))
const shopWas = must(await db.from('settings').select('shop_open').eq('id', 1).single()).shop_open
const prod = Object.fromEntries(Object.entries(skus).map(([k, s]) => [k, before.find((p) => p.sku === s)]))
if (Object.values(prod).some((p) => !p)) throw new Error('Launch teas missing: apply the migrations first')
const available = async (id) => Number(must(await db.from('v_stock').select('available').eq('product_id', id).single()).available)
const setStock = async (id, n) => { const d = n - await available(id); if (d) must(await db.from('stock_movements').insert({ product_id: id, qty: d, type: 'adjustment', reason: 'shop test' })) }
const stockWas = { imara: await available(prod.imara.id), moto: await available(prod.moto.id) }

const paybill0 = must(await db.from('settings').select('paybill_no, paybill_auto_at').eq('id', 1).single())
try {
  must(await db.from('settings').update({ shop_open: false }).eq('id', 1))
  must(await db.from('products').update({ active: true, sell_online: true, cleared_for_sale: true, kebs_permit_ref: 'TEST-1', sell_price: 4000 }).in('sku', [skus.imara, skus.moto]))
  must(await db.from('products').update({ cleared_for_sale: false }).eq('sku', skus.mizani))
  await setStock(prod.imara.id, 6); await setStock(prod.moto.id, 0)

  // 1. Closed
  const c0 = await call('catalogue')
  check('closed shop lists nothing and shows no prices', c0.body.open === false && c0.body.items.length === 0, c0.body)
  const r0 = await call('orders', order())
  check('closed shop refuses orders', r0.status === 409 && r0.body.error === 'closed', r0.body)
  must(await db.from('settings').update({ shop_open: true }).eq('id', 1))

  // 2. Catalogue
  const c1 = await call('catalogue', null, { origin: 'http://localhost:5173' })
  const tea = (s) => c1.body.items.find((i) => i.slug === s)
  check('open shop lists cleared teas with ERP price and stock', c1.body.open && tea('imara')?.price === 4000 && tea('imara').inStock && tea('moto')?.inStock === false && !tea('mizani'), c1.body)
  check('catalogue leaks no SKU or internal name', !/TRB|HT-|Joint|Comfort/i.test(JSON.stringify(c1.body)))
  check('CORS allows the website only', c1.headers.get('access-control-allow-origin') === 'http://localhost:5173'
    && !(await call('catalogue', null, { origin: 'https://evil.example' })).headers.get('access-control-allow-origin'))

  // 2b. The KES 1 test item is on sale to everyone
  const t1 = await call('orders', order({ items: [{ slug: 'test', qty: 1 }] }))
  check('test item is listed and sold at KES 1', tea('test')?.price === 1 && t1.body.state === 'waiting' && t1.body.total === 1, [tea('test'), t1.body])

  // 2c. Website enquiries
  const enquiry = (o = {}) => call('enquiries', { name: 'Enquiry Test', email: 'asker@terebra.local', message: `Hello ${randomUUID()}`, ...o })
  const e1 = { message: `Question ${randomUUID()}` }, eq = await enquiry(e1)
  const mailed = must(await db.from('notification_outbox').select('to_address').eq('template', 'website_enquiry').like('body', `%${e1.message}%`))
  const told = must(await db.from('notifications').select('id').like('body', `%${e1.message}%`).limit(1))
  check('an enquiry is emailed to the team and staff are alerted', eq.status === 200 && mailed.length === 1 && mailed[0].to_address === 'info@terebra.africa' && told.length === 1, { eq: eq.body, mailed })
  check('an enquiry without a proper email is refused', (await enquiry({ email: 'a@b.c, victim@x.y' })).status === 422)

  // 3. Refusals
  const bad = await Promise.all([
    call('orders', order({ items: [{ slug: 'mizani', qty: 1 }] })), call('orders', order({ items: [{ slug: 'moto', qty: 1 }] })),
    call('orders', order({ items: [{ slug: 'imara', qty: 11 }] })), call('orders', order({ items: [{ slug: 'imara', qty: 1.5 }] })),
    call('orders', order({ items: [{ slug: 'imara', qty: 1 }, { slug: 'imara', qty: 1 }] })), call('orders', order({ items: [] })),
    call('orders', order({ phone: '12345', address: '', name: '', consent: false })), call('orders', order({ company_website: 'spam' })),
  ])
  check('uncleared tea refused', bad[0].body.error === 'unavailable', bad[0].body)
  check('out-of-stock tea refused', bad[1].body.error === 'out_of_stock' && bad[1].body.item === 'Moto Spark', bad[1].body)
  check('bad quantities, duplicates and empty carts refused', bad.slice(2, 6).every((r) => r.status === 400), bad.slice(2, 6).map((r) => r.body))
  check('missing details name their fields', ['name', 'phone', 'address', 'consent'].every((f) => bad[6].body.fields?.[f]), bad[6].body)
  check('honeypot refused', bad[7].status === 400)

  // 4. Pay: browser price ignored, double click = one order and one prompt
  const o1 = order({ total: 1, items: [{ slug: 'imara', qty: 2, price: 1 }] })
  const twice = await Promise.all([call('orders', o1), call('orders', o1)])
  const mine = pushes.filter((p) => p.PhoneNumber === '254' + o1.phone.slice(1))
  check('double click makes one order and one prompt, at the ERP price', twice.every((r) => r.status === 200) && mine.length === 1 && mine[0].Amount === 8000, { mine, twice: twice.map((r) => r.body) })
  const s1 = await so(o1.key)
  check('order is marked web, with delivery details in the notes', s1.source === 'web' && s1.notes.includes('Test Road') && Number(s1.invoices[0].total) === 8000, s1)
  check('invoice uses the public tea name', s1.invoices[0].invoice_lines[0].description === 'Imara Move, 60 g', s1.invoices[0])
  check('waiting: a retry sends no second prompt', (await call(`orders/${o1.key}/pay`, {})).body.state === 'waiting' && pushes.filter((p) => p.PhoneNumber === mine[0].PhoneNumber).length === 1)
  const rc = code()
  await callback(mine[0].id, 0, rc, 8000); await callback(mine[0].id, 0, rc, 8000)
  const paid = await until(async () => { const r = await call(`orders/${o1.key}`); return r.body.state === 'paid' && r.body })
  check('callback marks it paid with the receipt', paid?.receipt === rc && paid.total === 8000, paid)
  check('status shows no personal details', !/Shop Test|0799|254799|terebra\.local|Test Road/.test(JSON.stringify(paid)), paid)
  const alert = await until(async () => must(await db.from('notifications').select('id').eq('link', `/sales-orders/${s1.id}`).limit(1)).length)
  check('invoice paid, one payment stored, staff alerted', (await so(o1.key)).invoices[0].status === 'paid'
    && must(await db.from('payments').select('id').eq('mpesa_trans_id', rc)).length === 1 && Boolean(alert))
  const pay1 = must(await db.from('payments').select('id').eq('mpesa_trans_id', rc).single()).id
  const mail1 = await until(async () => { const m = must(await db.from('notification_outbox').select('to_address, subject').eq('related_id', pay1).eq('channel', 'email')); return m.length && m })
  const rcpt = must(await db.from('receipts').select('receipt_no, total_received, transaction_ref, receipt_lines(this_payment, balance)').eq('payment_id', pay1))
  check('one official receipt is issued for the payment', rcpt.length === 1 && Number(rcpt[0].total_received) === 8000 && rcpt[0].transaction_ref === rc && Number(rcpt[0].receipt_lines[0]?.balance) === 0, rcpt)
  check('one receipt email goes to the address typed at checkout', mail1?.length === 1 && mail1[0].to_address === 'shopper@terebra.local', mail1)
  await call(`orders/${o1.key}/pay`, {})
  check('a paid order is never prompted again', pushes.filter((p) => p.PhoneNumber === mine[0].PhoneNumber).length === 1)

  // 5. Cancelled, then try again; then no callback at all
  const o2 = order({ fulfilment: 'pickup', address: '' })
  await call('orders', o2)
  await callback(pushes.at(-1).id, 1032)
  check('cancelled prompt shows as cancelled', (await call(`orders/${o2.key}`)).body.state === 'cancelled')
  const inv2 = (await so(o2.key)).invoices[0].id
  await db.from('sales_orders').update({ web_prompt_at: new Date(Date.now() - 60_000).toISOString() }).eq('web_key', o2.key)
  const n = pushes.length
  check('try again sends a new prompt', (await call(`orders/${o2.key}/pay`, {})).body.state === 'waiting' && pushes.length === n + 1)
  await db.from('stk_requests').update({ created_at: new Date(Date.now() - 90_000).toISOString() }).eq('invoice_id', inv2).eq('status', 'cancelled')
  await db.from('stk_requests').update({ created_at: new Date(Date.now() - 40_000).toISOString() }).eq('invoice_id', inv2).eq('status', 'sent')
  check('no callback, still processing: keeps waiting', (await call(`orders/${o2.key}`)).body.state === 'waiting')
  await db.from('sales_orders').update({ web_checked_at: null }).eq('web_key', o2.key)
  queryAnswer = { ResultCode: '4999', ResultDesc: 'still under processing' }
  check('Daraja code 4999 is not taken as a failure', (await call(`orders/${o2.key}`)).body.state === 'waiting')
  await db.from('sales_orders').update({ web_checked_at: null }).eq('web_key', o2.key)
  queryAnswer = { ResultCode: '0', ResultDesc: 'ok' }
  check('no callback: the status check finds the payment', (await call(`orders/${o2.key}`)).body.state === 'paid')
  queryAnswer = null
  const rc2 = code(); await callback(pushes.at(-1).id, 0, rc2, 4000)
  check('late callback only adds the receipt', (await call(`orders/${o2.key}`)).body.receipt === rc2
    && must(await db.from('payment_allocations').select('id').eq('invoice_id', inv2)).length === 1)

  // 5b. The Paybill reports a prompt's money before the prompt's own result: receipt PDF and staff alert still go out, once
  {
    await setStock(prod.imara.id, 4)
    const o = order(); await call('orders', o)
    const s = await so(o.key), rc = code(), push = pushes.at(-1)
    await fetch(`${BASE}/api/pay/c2b/confirmation/${T}`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ TransID: rc, TransTime: '20261224101500', TransAmount: '4000', BusinessShortCode: '3293165', BillRefNumber: s.invoices[0].invoice_no, FirstName: 'SHOP' }) })
    const alerts = () => db.from('notifications').select('user_id').eq('link', `/sales-orders/${s.id}`).then(must)
    const told = await until(async () => (await alerts()).length)
    await callback(push.id, 0, rc, 4000); await wait(1500)
    const pays = must(await db.from('payments').select('id').eq('bill_ref', s.invoices[0].invoice_no))
    const mails = must(await db.from('notification_outbox').select('to_address').eq('related_id', pays[0].id).eq('channel', 'email'))
    const rcpts = must(await db.from('receipts').select('id').eq('payment_id', pays[0].id))
    check('Paybill report first: one payment, one receipt, one email, one alert', pays.length === 1 && rcpts.length === 1 && mails.length === 1 && mails[0].to_address === 'shopper@terebra.local' && told > 0 && (await alerts()).length === told, { pays, rcpts, mails, told })
  }

  // 6. Existing customers: details untouched, credit not spent
  const p6 = phone(), p7 = phone()
  const known = must(await db.from('customers').insert({ full_name: 'Known Person', phone: p6, email: 'known@terebra.local' }).select('id').single())
  const rich = must(await db.from('customers').insert({ full_name: 'Has Credit', phone: p7 }).select('id').single())
  must(await db.from('customer_credits').insert({ customer_id: rich.id, amount: 9000, note: 'shop test' }))
  await setStock(prod.imara.id, 4)
  const o6 = order({ phone: p6, name: 'Someone Else', email: 'else@terebra.local' }), o7 = order({ phone: p7 })
  await call('orders', o6); await call('orders', o7)
  const s6 = await so(o6.key), s7 = await so(o7.key)
  check('existing customer is reused and not changed', s6.customer_id === known.id && s6.customers.full_name === 'Known Person' && s6.customers.email === 'known@terebra.local', s6)
  const credit = must(await db.from('customer_credits').select('amount').eq('customer_id', rich.id)).reduce((t, x) => t + Number(x.amount), 0)
  check('a stranger cannot spend a customer’s credit', s7.customer_id !== rich.id && credit === 9000 && s7.invoices[0].status === 'unpaid', { s7, credit })

  const o9 = order({ phone: p6, email: 'else@terebra.local' }); await call('orders', o9)
  const rc6 = code()
  await callback(pushes.at(-1).id, 0, rc6, 4000)
  const mail6 = await until(async () => {
    const p = must(await db.from('payments').select('id').eq('mpesa_trans_id', rc6))
    const m = p.length ? must(await db.from('notification_outbox').select('to_address').eq('related_id', p[0].id).eq('channel', 'email')) : []
    return m.length && m
  })
  check('the receipt goes to the typed email, not the one on file', mail6?.length === 1 && mail6[0].to_address === 'else@terebra.local', mail6)

  // 6b. A portal account registered with somebody else's (unverified) number must not collect their orders
  const p8 = phone()
  const portal = must(await db.from('customers').insert({ full_name: 'Portal User', phone: p8 }).select('id').single())
  const user = must(await db.auth.admin.createUser({ email: `portal-${randomUUID()}@terebra.local`, password: randomUUID(), email_confirm: true })).user
  try {
    must(await db.from('profiles').upsert({ id: user.id, full_name: 'Portal User', role: 'customer', customer_id: portal.id }).select('id'))
    const o8 = order({ phone: p8 }); await call('orders', o8)
    check('an order is not attached to a portal account with the same phone', (await so(o8.key)).customer_id !== portal.id)
  } finally { await db.auth.admin.deleteUser(user.id) }

  // 6b. Paid to the Paybill: the customer types the M-Pesa code
  {
  await setStock(prod.imara.id, 20)
  const byCode = (o = {}) => order({ mpesa_code: code(), ...o })
  const claim = async (c) => must(await db.from('payment_codes').select('id, status, payment_id').eq('code', c).order('created_at', { ascending: false }).limit(1))[0]
  const c2b = (id, amount) => fetch(`${BASE}/api/pay/c2b/confirmation/${T}`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ TransID: id, TransTime: '20261224150000', TransAmount: String(amount), BusinessShortCode: '3293165', BillRefNumber: 'SHOP TEST', MSISDN: '254700000000', FirstName: 'SHOP' }) })
  const mails = async (to) => must(await db.from('notification_outbox').select('id').eq('to_address', to).eq('template', 'payment_receipt'))
  const sent0 = pushes.length, k1 = byCode({ email: `k1-${randomUUID().slice(0, 8)}@terebra.local` }), rk1 = await call('orders', k1)
  check('a typed code does not mark the order paid', rk1.body.state === 'checking' && (await so(k1.key)).invoices[0].status === 'unpaid', rk1.body)
  check('no M-Pesa prompt is sent for a Paybill order', pushes.length === sent0)
  check('no receipt is emailed before the payment is confirmed', (await mails(k1.email)).length === 0)
  check('the same request again is the same order', (await call('orders', k1)).body.orderNo === rk1.body.orderNo)
  const reuse = await call('orders', byCode({ mpesa_code: k1.mpesa_code.toLowerCase() }))
  check('another order cannot use the same code', reuse.status === 409 && reuse.body.error === 'code_used', reuse.body)
  const manual = await db.from('payments').insert({ source: 'manual', method: 'mpesa', mpesa_trans_id: k1.mpesa_code, amount: 1 })
  check('staff cannot record a code that is waiting for a website order', /To confirm/.test(manual.error?.message ?? ''), manual.error)
  check('confirming without the money or a staff check is refused', Boolean((await db.rpc('confirm_payment_code', { p_id: (await claim(k1.mpesa_code)).id })).error))
  await c2b(k1.mpesa_code, 4000)
  const auto = await until(async () => { const r = (await call(`orders/${k1.key}`)).body; return r.state === 'paid' ? r : null })
  check('it is paid by itself when Safaricom reports that code', auto?.receipt === k1.mpesa_code, auto)
  check('and the receipt is emailed to the address typed', Boolean(await until(async () => (await mails(k1.email)).length === 1)))
  check('a code that paid an order is used up', (await call('orders', byCode({ mpesa_code: k1.mpesa_code }))).body.error === 'code_used')

  const early = code(); await c2b(early, 4000); await until(async () => must(await db.from('payments').select('id').eq('mpesa_trans_id', early))[0])
  check('a payment that arrived first confirms the order at once', (await call('orders', byCode({ mpesa_code: early }))).body.state === 'paid')
  const short = code(); await c2b(short, 10); await until(async () => must(await db.from('payments').select('id').eq('mpesa_trans_id', short))[0])
  const ks = byCode({ mpesa_code: short })
  check('a payment that is too small does not pay the order', (await call('orders', ks)).body.state === 'checking' && Boolean((await db.rpc('confirm_payment_code', { p_id: (await claim(short)).id, p_staff: true })).error))

  const k2 = byCode(); await call('orders', k2)
  must(await db.rpc('reject_payment_code', { p_id: (await claim(k2.mpesa_code)).id }))
  check('a rejected code asks for another', (await call(`orders/${k2.key}`)).body.state === 'code_rejected')
  const second = code(), r2 = await call(`orders/${k2.key}/code`, { mpesa_code: second })
  check('the customer can enter another code', r2.body.state === 'checking', r2.body)
  must(await db.rpc('confirm_payment_code', { p_id: (await claim(second)).id, p_staff: true }))
  check('staff confirmation pays the order', (await so(k2.key)).invoices[0].status === 'paid' && (await call(`orders/${k2.key}`)).body.receipt === second)
  const twice = code(), both = await Promise.all([call('orders', byCode({ mpesa_code: twice })), call('orders', byCode({ mpesa_code: twice }))])
  check('two orders racing with one code: one wins', both.filter((r) => r.status === 200).length === 1 && both.some((r) => r.body.error === 'code_used'), both.map((r) => r.body))
  const bad = await call('orders', byCode({ mpesa_code: 'ABC', email: '' }))
  check('a bad code and a missing email are refused', Boolean(bad.body.fields?.mpesa_code && bad.body.fields?.email), bad.body)
  await db.from('sales_orders').update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq('web_key', ks.key)
  await db.rpc('expire_web_orders')
  check('an order whose code is being checked does not expire', (await so(ks.key)).status === 'open')
  const pub = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  check('the public cannot read or confirm codes', !(await pub.from('payment_codes').select('id')).data?.length && Boolean((await pub.rpc('confirm_payment_code', { p_id: (await claim(short)).id, p_staff: true })).error)
    && Boolean((await pub.rpc('submit_payment_code', { p_key: ks.key, p_code: code(), p_name: 'x' })).error))

  // Paybill connected: the system confirms codes, and only our own Paybill's payments count
  must(await db.from('settings').update({ paybill_no: '3293165', paybill_auto_at: new Date().toISOString() }).eq('id', 1).select('id'))
  const report = (id, amount, extra = {}) => fetch(`${BASE}/api/pay/c2b/confirmation/${T}`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ TransID: id, TransTime: '20261224150000', TransAmount: String(amount), BusinessShortCode: '3293165', BillRefNumber: 'x', MSISDN: '254700000000', FirstName: 'WANJA', LastName: 'KAMAU', ...extra }) })
  const wrong = byCode({ name: '' }), rw = await call('orders', wrong)
  check('a Paybill order needs no name', rw.body.state === 'checking', rw.body)
  must(await db.from('payment_codes').update({ created_at: new Date(Date.now() - 60_000).toISOString() }).eq('code', wrong.mpesa_code).select('id'))
  check('a code that never arrives asks the customer to check it', (await call(`orders/${wrong.key}`)).body.state === 'code_not_found')
  const right = code(), fixed = await call(`orders/${wrong.key}/code`, { mpesa_code: right })
  check('the corrected code replaces the wrong one', fixed.body.state === 'checking' && (await claim(wrong.mpesa_code)).status === 'rejected', fixed.body)
  await report(right, 4000)
  const done = await until(async () => { const r = (await call(`orders/${wrong.key}`)).body; return r.state === 'paid' ? r : null })
  const who = must(await db.from('customers').select('full_name').eq('id', (await so(wrong.key)).customer_id).single()).full_name
  check('the system confirms it and takes the name from the payment', done?.receipt === right && /wanja/i.test(who), { done, who })
  const fake = code(); await report(fake, 4000, { BusinessShortCode: '174379' }); await until(async () => must(await db.from('payments').select('id').eq('mpesa_trans_id', fake))[0])
  const kf = byCode({ mpesa_code: fake })
  check('a test-system payment does not pay an order', (await call('orders', kf)).body.state === 'checking' && (await call(`orders/${kf.key}`)).body.state !== 'paid')
  }

  // 7. Last pack: two buyers at once
  await setStock(prod.imara.id, 1)
  const race = await Promise.all([call('orders', order()), call('orders', order())])
  check('two buyers, one pack: one sale', race.filter((r) => r.status === 200).length === 1 && race.some((r) => r.body.error === 'out_of_stock'), race.map((r) => r.body))
  check('stock never goes below zero', await available(prod.imara.id) === 0)

  // 8. Expiry through the daily job
  await callback(pushes.find((p) => p.PhoneNumber === '254' + p6.slice(1)).id, 1032)
  const past = new Date(Date.now() - 60_000).toISOString()
  await db.from('sales_orders').update({ expires_at: past }).in('web_key', [o1.key, o6.key, o7.key])
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  await db.from('invoices').update({ due_date: today }).eq('id', s6.invoices[0].id)
  const cron = await fetch(`${BASE}/api/cron/daily`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }).then((r) => r.json())
  check('unpaid order expires and frees its pack', (await call(`orders/${o6.key}`)).body.state === 'expired' && await available(prod.imara.id) === 1, cron)
  check('an expired order gets no payment reminder', must(await db.from('reminders').select('id').eq('invoice_id', s6.invoices[0].id)).length === 0)
  check('an expired order cannot be paid again', (await call(`orders/${o6.key}/pay`, {})).body.state === 'expired')
  check('paid orders and orders with a prompt open do not expire', (await so(o1.key)).status === 'open' && (await so(o7.key)).status === 'open')

  // 9. Limits and access
  await setStock(prod.imara.id, 5)
  const p9 = phone()
  for (let i = 0; i < 3; i++) await call('orders', order({ phone: p9 }))
  check('fourth prompt to one phone in 10 minutes refused', (await call('orders', order({ phone: p9 }))).status === 429)
  check('unknown and malformed order keys: 404', (await call(`orders/${randomUUID()}`)).status === 404 && (await call('orders/nope')).status === 404)
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  check('the public database key cannot call the order functions', Boolean((await anon.rpc('create_web_order', { p: {} })).error) && Boolean((await anon.rpc('expire_web_orders')).error))
} finally {
  // Leave the local catalogue as it was found: settle leftovers, then restore flags and stock.
  await db.from('settings').update(paybill0).eq('id', 1)
  await db.from('payment_codes').update({ status: 'rejected' }).eq('status', 'pending').like('phone', '254799%')
  await db.from('stk_requests').update({ status: 'failed' }).in('checkout_request_id', pushes.map((p) => p.id)).eq('status', 'sent')
  await db.from('sales_orders').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('source', 'web').eq('status', 'open').in('customer_id',
    must(await db.from('customers').select('id').like('phone', '254799%')).map((c) => c.id))
  await db.rpc('expire_web_orders')
  await setStock(prod.imara.id, stockWas.imara); await setStock(prod.moto.id, stockWas.moto)
  for (const { id, ...p } of before) await db.from('products').update(p).eq('id', id)
  await db.from('settings').update({ shop_open: shopWas }).eq('id', 1)
  fake.close(); fake.closeAllConnections()
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll shop checks passed')
process.exit(failures ? 1 : 0)
