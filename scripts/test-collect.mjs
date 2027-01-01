// Milestone 3 end-to-end against the LOCAL stack: C2B confirmation, duplicates, STK callback,
// daily cron (reminders once only). Needs a dev server on BASE_URL started with .env.test.local.
import { createClient } from '@supabase/supabase-js'

const BASE = process.env.BASE_URL ?? 'http://localhost:3010'
const T = process.env.MPESA_CALLBACK_TOKEN
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
if (!/127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL)) throw new Error('Refusing to run against a non-local database')
let failures = 0
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`); if (!ok) failures++ }
const code = () => 'S' + Math.random().toString(36).slice(2, 11).toUpperCase().padEnd(9, 'X')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const plusDays = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const post = (path, body) => fetch(`${BASE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

// A fresh customer + invoice (service role is trusted by the SQL functions)
const { data: cust } = await db.from('customers').insert({ full_name: 'Collect Test', phone: '0711' + String(Date.now()).slice(-6) }).select().single()
const { data: product } = await db.from('products').select('id, sell_price').eq('sku', 'HT-TONIC-100').single()
const { data: so } = await db.rpc('create_sales_order', { p: { customer_id: cust.id, lines: [{ product_id: product.id, qty: 2 }] } })
const total = 2 * Number(product.sell_price)

// 1. C2B confirmation with the invoice number typed in lower case without dashes
const trans = code()
const c2b = { TransactionType: 'Pay Bill', TransID: trans, TransTime: '20261217101500', TransAmount: String(total - 200),
  BusinessShortCode: '600000', BillRefNumber: so.invoice_no.toLowerCase().replace(/-/g, ''), MSISDN: '2547 ***** 126', FirstName: 'JOHN' }
const r1 = await post(`/api/pay/c2b/confirmation/${T}`, c2b)
const j1 = await r1.json()
check('C2B confirmation answers ResultCode 0', r1.status === 200 && j1.ResultCode === 0, JSON.stringify(j1))
await wait(1500)
const { data: p1 } = await db.from('payments').select('id, match_status, amount, received_at').eq('mpesa_trans_id', trans).single()
check('payment stored and matched after the response', p1?.match_status === 'matched', JSON.stringify(p1))
check('M-Pesa time stored in Nairobi time', new Date(p1.received_at).toISOString() === '2026-12-17T07:15:00.000Z', p1.received_at)
const { data: inv1 } = await db.from('invoices').select('status, amount_paid').eq('id', so.invoice_id).single()
check('invoice part paid by the confirmation', inv1.status === 'part_paid' && Number(inv1.amount_paid) === total - 200, JSON.stringify(inv1))
const { data: receipt } = await db.from('notification_outbox').select('body').eq('related_id', p1.id).eq('template', 'payment_receipt').maybeSingle()
check('SMS receipt queued with the balance', !!receipt && receipt.body.includes('balance'), receipt?.body)

// 2. Same TransID again: no double posting
const r2 = await post(`/api/pay/c2b/confirmation/${T}`, c2b)
await wait(800)
const { count } = await db.from('payments').select('id', { count: 'exact', head: true }).eq('mpesa_trans_id', trans)
check('repeated confirmation is acknowledged but not double-posted', r2.status === 200 && count === 1, `count=${count}`)

// 2b. A prompt stores the payment without a name; the Paybill confirmation of the same money adds it, and never replaces one.
const named = code()
await db.rpc('record_mpesa_payment', { p_code: named, p_amount: 5, p_bill_ref: 'NAMETEST', p_msisdn: null, p_payer_name: null, p_received_at: new Date().toISOString(), p_raw: {} })
await post(`/api/pay/c2b/confirmation/${T}`, { ...c2b, TransID: named, TransAmount: '5', BillRefNumber: 'NAMETEST', FirstName: 'WANJA', LastName: 'KAMAU' })
const nameOf = async () => (await db.from('payments').select('payer_name').eq('mpesa_trans_id', named)).data
check('payer name comes from the M-Pesa transaction', (await nameOf()).length === 1 && (await nameOf())[0].payer_name === 'WANJA KAMAU', JSON.stringify(await nameOf()))
await post(`/api/pay/c2b/confirmation/${T}`, { ...c2b, TransID: named, TransAmount: '5', BillRefNumber: 'NAMETEST', FirstName: 'SOMEONE' })
check('a payer name already stored is kept', (await nameOf())[0].payer_name === 'WANJA KAMAU')

// 3. Wrong token
const r3 = await post('/api/pay/c2b/confirmation/wrongtoken', c2b)
check('callback with a wrong token is refused', r3.status === 403, r3.status)

// 4. Unknown reference -> unmatched queue + in-app notification
const trans2 = code()
await post(`/api/pay/c2b/confirmation/${T}`, { ...c2b, TransID: trans2, BillRefNumber: 'HELLO', TransAmount: '50' })
await wait(1500)
const { data: p2 } = await db.from('payments').select('match_status').eq('mpesa_trans_id', trans2).single()
check('unknown account number goes to the unmatched queue', p2?.match_status === 'unmatched', JSON.stringify(p2))

// 5. STK callback for the balance; then the C2B copy of the same receipt is ignored
const checkout = 'ws_CO_' + Date.now()
await db.from('stk_requests').insert({ invoice_id: so.invoice_id, phone: cust.phone, amount: 200, checkout_request_id: checkout, merchant_request_id: 'm1' })
const receiptNo = code()
const stk = { Body: { stkCallback: { MerchantRequestID: 'm1', CheckoutRequestID: checkout, ResultCode: 0, ResultDesc: 'The service request is processed successfully.',
  CallbackMetadata: { Item: [{ Name: 'Amount', Value: 200 }, { Name: 'MpesaReceiptNumber', Value: receiptNo }, { Name: 'TransactionDate', Value: 20261217103000 }, { Name: 'PhoneNumber', Value: Number(cust.phone) }] } } } }
const r5 = await post(`/api/pay/stk/callback/${T}`, stk)
await wait(1500)
const { data: sr } = await db.from('stk_requests').select('status, mpesa_receipt').eq('checkout_request_id', checkout).single()
check('STK callback marks the prompt successful', r5.status === 200 && sr.status === 'success' && sr.mpesa_receipt === receiptNo, JSON.stringify(sr))
const { data: inv2 } = await db.from('invoices').select('status').eq('id', so.invoice_id).single()
check('STK payment completes the invoice', inv2.status === 'paid', inv2.status)
await post(`/api/pay/c2b/confirmation/${T}`, { ...c2b, TransID: receiptNo, TransAmount: '200' })
await wait(800)
const { count: c2 } = await db.from('payments').select('id', { count: 'exact', head: true }).eq('mpesa_trans_id', receiptNo)
check('C2B copy of an STK payment does not double-post', c2 === 1, `count=${c2}`)

// 6. Cancelled prompt
const checkout2 = 'ws_CO_c' + Date.now()
await db.from('stk_requests').insert({ invoice_id: so.invoice_id, phone: cust.phone, amount: 1, checkout_request_id: checkout2 })
await post(`/api/pay/stk/callback/${T}`, { Body: { stkCallback: { MerchantRequestID: 'm2', CheckoutRequestID: checkout2, ResultCode: 1032, ResultDesc: 'Request cancelled by user' } } })
const { data: sr2 } = await db.from('stk_requests').select('status').eq('checkout_request_id', checkout2).single()
check('cancelled prompt recorded as cancelled', sr2.status === 'cancelled', sr2.status)

// 6b. Prompt for the customer's whole balance: account = customer number, oldest invoice paid first,
//     the rest goes to the next one; a repeated callback stores nothing new.
{
  const { data: c2 } = await db.from('customers').insert({ full_name: 'Balance Prompt Test', phone: '0712' + String(Date.now()).slice(-6) }).select().single()
  const { data: older } = await db.rpc('create_sales_order', { p: { customer_id: c2.id, lines: [{ product_id: product.id, qty: 1 }] } })
  await db.from('invoices').update({ invoice_date: plusDays(-5) }).eq('id', older.invoice_id)
  const { data: newer } = await db.rpc('create_sales_order', { p: { customer_id: c2.id, lines: [{ product_id: product.id, qty: 1 }] } })
  const price = Number(product.sell_price)
  const co = 'ws_CO_b' + Date.now()
  await db.from('stk_requests').insert({ customer_id: c2.id, account_ref: c2.customer_no, phone: c2.phone, amount: price + 100, checkout_request_id: co })
  const rc = code()
  const body = { Body: { stkCallback: { MerchantRequestID: 'm3', CheckoutRequestID: co, ResultCode: 0, ResultDesc: 'ok',
    CallbackMetadata: { Item: [{ Name: 'Amount', Value: price + 100 }, { Name: 'MpesaReceiptNumber', Value: rc }, { Name: 'PhoneNumber', Value: Number(c2.phone) }] } } } }
  await post(`/api/pay/stk/callback/${T}`, body)
  await wait(1500)
  await post(`/api/pay/stk/callback/${T}`, body)
  await wait(800)
  const { data: pays } = await db.from('payments').select('id, bill_ref, match_status').eq('mpesa_trans_id', rc)
  const { data: link } = await db.from('stk_requests').select('payment_id').eq('checkout_request_id', co).single()
  check('balance prompt stored once, with the customer number, linked to the prompt', pays?.length === 1 && pays[0].bill_ref === c2.customer_no && link.payment_id === pays[0].id, JSON.stringify({ pays, link }))
  const { data: invs } = await db.from('v_invoice_balance').select('id, status, amount_paid').in('id', [older.invoice_id, newer.invoice_id])
  const o = invs.find((x) => x.id === older.invoice_id), n = invs.find((x) => x.id === newer.invoice_id)
  check('oldest invoice paid first, the extra 100 goes on the next one', o?.status === 'paid' && n?.status === 'part_paid' && Number(n.amount_paid) === 100, JSON.stringify({ invs, pays }))
}

// 6c. The same money reported by the status check (no code) and by the Paybill (with the code) is one payment,
//     in either order, at the same moment, and whatever the callback adds. Two real payments stay two.
{
  const price = Number(product.sell_price)
  const setup = async (tag) => {
    const { data: o } = await db.rpc('create_sales_order', { p: { customer_id: cust.id, lines: [{ product_id: product.id, qty: 1 }] } })
    const { data: k, error } = await db.from('stk_requests').insert({ invoice_id: o.invoice_id, account_ref: o.invoice_no, phone: cust.phone, amount: price, checkout_request_id: `ws_CO_${tag}${Date.now()}`, status: 'success' }).select('id, checkout_request_id').single()
    if (error) throw new Error(error.message)
    return { ...o, k }
  }
  const status = (o) => db.rpc('record_mpesa_payment', { p_stk: o.k.id, p_code: null, p_amount: price, p_bill_ref: o.invoice_no, p_msisdn: cust.phone, p_payer_name: null, p_received_at: null, p_raw: {} })
  const paybill = (o, c) => post(`/api/pay/c2b/confirmation/${T}`, { ...c2b, TransID: c, TransAmount: String(price), BillRefNumber: o.invoice_no.toLowerCase() })
  const callback = (o, c) => post(`/api/pay/stk/callback/${T}`, { Body: { stkCallback: { MerchantRequestID: 'm', CheckoutRequestID: o.k.checkout_request_id, ResultCode: 0, ResultDesc: 'ok',
    CallbackMetadata: { Item: [{ Name: 'Amount', Value: price }, { Name: 'MpesaReceiptNumber', Value: c }] } } } })
  const stored = async (o) => {
    const { data } = await db.from('payments').select('id, mpesa_trans_id').ilike('bill_ref', o.invoice_no)
    const { data: k } = await db.from('stk_requests').select('payment_id').eq('id', o.k.id).single()
    return { codes: data.map((p) => p.mpesa_trans_id).sort(), linked: data.some((p) => p.id === k.payment_id) }
  }
  const once = (s, c) => s.codes.length === 1 && s.codes[0] === c && s.linked
  const [a, b, c, d, e] = [await setup('a'), await setup('b'), await setup('c'), await setup('d'), await setup('e')]
  const [ca, cb, cc, cd, cd2, ce] = Array.from({ length: 6 }, code)

  const first = await status(a)
  check('status check stores the payment', !first.error && !!first.data, first.error?.message)
  await paybill(a, ca); await callback(a, ca); await paybill(a, ca)
  check('status check, then Paybill, then callback: one payment', once(await stored(a), ca), JSON.stringify(await stored(a)))

  await paybill(b, cb); await wait(1000)
  const again = await status(b)
  await callback(b, cb)
  check('Paybill, then status check, then callback: one payment', !again.error && again.data === null && once(await stored(b), cb), JSON.stringify({ again, s: await stored(b) }))

  await Promise.all([paybill(c, cc), status(c), callback(c, cc), status(c), paybill(c, cc)])
  check('all reports at the same moment: one payment', once(await stored(c), cc), JSON.stringify(await stored(c)))

  await status(d); await paybill(d, cd); await paybill(d, cd2); await callback(d, cd)
  const two = await stored(d)
  check('a customer who really pays twice is counted twice', two.codes.join() === [cd, cd2].sort().join(), JSON.stringify(two))

  await paybill(e, ce); await wait(1000); await callback(e, ce); await status(e)
  check('Paybill, then callback, then status check: one payment', once(await stored(e), ce), JSON.stringify(await stored(e)))
}

// 7. Daily cron: auth, overdue, reminders exactly once
const unauth = await fetch(`${BASE}/api/cron/daily`)
check('cron refuses requests without the secret', unauth.status === 401, unauth.status)
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
const plus = (n) => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const { data: so2 } = await db.rpc('create_sales_order', { p: { customer_id: cust.id, lines: [{ product_id: product.id, qty: 1 }] } })
await db.from('invoices').update({ due_date: plus(2) }).eq('id', so2.invoice_id)              // day 5 reminder today
const { data: so3 } = await db.rpc('create_sales_order', { p: { customer_id: cust.id, lines: [{ product_id: product.id, qty: 1 }] } })
await db.from('invoices').update({ due_date: plus(-3), status: 'unpaid' }).eq('id', so3.invoice_id) // day 10, overdue
const cron = () => fetch(`${BASE}/api/cron/daily`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }).then((r) => r.json())
const s1 = await cron()
const s2 = await cron()
const { data: rem } = await db.from('reminders').select('type, invoice_id').in('invoice_id', [so2.invoice_id, so3.invoice_id])
check('cron sends the day-5 and day-10 reminders', rem?.length === 2, JSON.stringify(rem))
check('second cron run sends nothing new', s2.reminders_sent === 0, JSON.stringify(s2))
const { data: inv3 } = await db.from('invoices').select('status').eq('id', so3.invoice_id).single()
check('past-due invoice flipped to overdue', inv3.status === 'overdue' && s1.marked_overdue >= 1, JSON.stringify(s1))

console.log(failures ? `\n${failures} check(s) failed` : '\nAll collect checks passed')
process.exit(failures ? 1 : 0)
