// Correction buttons (migration 0011) against the LOCAL database, as the seeded Admin and Lead users:
// credit note on a paid invoice, void payment, cancel order (Lead), reverse GRN, void supplier invoice.
// No dev server needed.  npm run test:corrections
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!/127\.0\.0\.1|localhost/.test(URL)) throw new Error('Refusing to run against a non-local database')
const service = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
async function as(role) {
  const sb = createClient(URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
  const { error } = await sb.auth.signInWithPassword({ email: `${role}@terebra.local`, password: 'Terebra123!' })
  if (error) throw new Error(`${role} sign-in: ${error.message}`)
  return sb
}
const admin = await as('admin')
const lead = await as('lead')

let failures = 0
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`); if (!ok) failures++ }
const code = () => ('T' + Math.random().toString(36).slice(2) + 'XXXXXXXXXX').slice(0, 10).toUpperCase()
const must = ({ data, error }, what) => { if (error) throw new Error(`${what}: ${error.message}`); return data }

const { data: product } = await service.from('products').select('id, sell_price').eq('sku', 'HT-TONIC-100').single()
const price = Number(product.sell_price)
const cust = must(await admin.from('customers').insert({ full_name: 'Corrections Test', phone: '0722' + String(Date.now()).slice(-6) }).select().single(), 'customer')
const newOrder = async (sb = admin, qty = 1) => must(await sb.rpc('create_sales_order', { p: { customer_id: cust.id, lines: [{ product_id: product.id, qty }] } }), 'order')
const pay = async (amount, mpesa = code()) => must(await admin.from('payments').insert({
  source: 'manual', method: 'mpesa', mpesa_trans_id: mpesa, amount, received_at: new Date().toISOString(),
}).select('id').single(), 'payment').id
const invoice = async (id) => (await service.from('v_invoice_balance').select('status, balance, amount_paid, credited').eq('id', id).single()).data
const credit = async () => (await service.from('customer_credits').select('amount').eq('customer_id', cust.id)).data.reduce((s, r) => s + Number(r.amount), 0)

// 1. Credit note on a fully paid invoice
{
  const so = await newOrder(admin, 2)
  const p = await pay(2 * price)
  must(await admin.rpc('apply_payment', { p_payment: p, p_invoice: so.invoice_id }), 'apply')
  check('invoice paid before the credit note', (await invoice(so.invoice_id)).status === 'paid')
  const before = await credit()
  const cn = await admin.rpc('create_credit_note', { p_invoice: so.invoice_id, p_amount: 100, p_reason: 'Returned one damaged pack' })
  check('credit note accepted on a paid invoice', !cn.error, cn.error?.message)
  const inv = await invoice(so.invoice_id)
  check('invoice still paid, balance zero (not negative)', inv.status === 'paid' && Number(inv.balance) === 0, JSON.stringify(inv))
  check('the 100 moved to customer credit', (await credit()) - before === 100, String((await credit()) - before))
  const tooMuch = await admin.rpc('create_credit_note', { p_invoice: so.invoice_id, p_amount: 2 * price, p_reason: 'x' })
  check('credit note above (total - credited) refused', !!tooMuch.error)
}

// 2. Void a payment; its M-Pesa code can be used again
{
  const so = await newOrder()
  const mcode = code()
  const p = await pay(price, mcode)
  must(await admin.rpc('apply_payment', { p_payment: p, p_invoice: so.invoice_id }), 'apply')
  const leadTry = await lead.rpc('void_payment', { p_payment: p, p_reason: 'test' })
  check('Lead cannot void a payment', !!leadTry.error)
  const v = await admin.rpc('void_payment', { p_payment: p, p_reason: 'Wrong amount typed' })
  check('Admin voids the payment', !v.error, v.error?.message)
  const { data: pv } = await service.from('payments').select('match_status, mpesa_trans_id, void_reason').eq('id', p).single()
  check('payment marked void and code released', pv.match_status === 'void' && pv.mpesa_trans_id === null && pv.void_reason.includes(mcode), JSON.stringify(pv))
  // (the 100 credit from test 1 was applied to this new invoice automatically, so it stays part paid by that much)
  const after = await invoice(so.invoice_id)
  check('the voided money is off the invoice again', after.status !== 'paid' && Number(after.amount_paid) === 100, JSON.stringify(after))
  const again = await admin.rpc('apply_payment', { p_payment: p, p_invoice: so.invoice_id })
  check('a void payment cannot be applied again', !!again.error)
  const reuse = await admin.from('payments').insert({ source: 'manual', method: 'mpesa', mpesa_trans_id: mcode, amount: price }).select('id').single()
  check('the same M-Pesa code can be recorded correctly', !reuse.error, reuse.error?.message)
}

// 3. Lead cancels an open order; not after delivery
{
  const so = await newOrder(lead)
  const c = await lead.rpc('cancel_sales_order', { p_so: so.so_id, p_reason: 'Customer changed their mind' })
  check('Lead cancels an open order', !c.error, c.error?.message)
  const { data: s } = await service.from('sales_orders').select('status').eq('id', so.so_id).single()
  const { count: held } = await service.from('stock_reservations').select('id', { count: 'exact', head: true })
    .is('released_at', null).in('so_line_id', (await service.from('so_lines').select('id').eq('so_id', so.so_id)).data.map((l) => l.id))
  check('order cancelled, invoice void, stock released', s.status === 'cancelled' && (await invoice(so.invoice_id)).status === 'void' && held === 0)
  const so2 = await newOrder()
  must(await admin.rpc('deliver_so', { p_so: so2.so_id }), 'deliver')
  const c2 = await admin.rpc('cancel_sales_order', { p_so: so2.so_id, p_reason: 'late' })
  check('a delivered order cannot be cancelled', !!c2.error)
  const leadVoid = await lead.from('invoices').update({ status: 'void' }).eq('id', so2.invoice_id).select()
  check('Lead still cannot void an invoice directly', !!leadVoid.error || (leadVoid.data ?? []).length === 0)
}

// 4. Reverse a GRN; blocked while the supplier has invoiced it; void the supplier invoice
{
  const onHand = async () => Number((await service.from('v_stock').select('on_hand').eq('product_id', product.id).single()).data.on_hand)
  const { data: s } = await service.from('suppliers').select('id').limit(1).single()
  const po = must(await admin.rpc('save_purchase_order', { p: { supplier_id: s.id, lines: [{ product_id: product.id, qty: 10 }] } }), 'po')
  must(await admin.rpc('set_po_status', { p_po: po.id, p_status: 'submitted' }), 'submit')
  must(await admin.rpc('set_po_status', { p_po: po.id, p_status: 'accepted' }), 'accept')
  const { data: pl } = await service.from('po_lines').select('id').eq('po_id', po.id).single()
  const start = await onHand()
  const grn = must(await admin.rpc('post_grn', { p: { po_id: po.id, lines: [{ po_line_id: pl.id, qty: 10 }] } }), 'grn')
  check('GRN adds the stock', (await onHand()) === start + 10)
  const si = must(await admin.rpc('submit_supplier_invoice', { p: { po_id: po.id, supplier_ref: 'TEST-' + Date.now(), lines: [{ po_line_id: pl.id, qty: 10 }] } }), 'si')
  const blocked = await admin.rpc('reverse_grn', { p_grn: grn.grn_id, p_reason: 'wrong qty' })
  check('reversal blocked while the supplier has invoiced the goods', !!blocked.error && /invoiced/.test(blocked.error.message), blocked.error?.message)
  const leadSi = await lead.rpc('void_supplier_invoice', { p_id: si.id, p_reason: 'x' })
  check('Lead cannot void a supplier invoice', !!leadSi.error)
  const vs = await admin.rpc('void_supplier_invoice', { p_id: si.id, p_reason: 'Replaced by corrected invoice' })
  check('Admin voids the supplier invoice', !vs.error, vs.error?.message)
  const payVoid = await admin.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 10, is_manual: true, manual_reason: 'test' })
  check('no payment can be recorded on a void supplier invoice', !!payVoid.error)
  const r = await admin.rpc('reverse_grn', { p_grn: grn.grn_id, p_reason: 'Counted twice' })
  check('GRN reversed', !r.error, r.error?.message)
  check('stock taken back out', (await onHand()) === start)
  const { data: g } = await service.from('goods_received').select('reversed_at, reversed_lines').eq('id', grn.grn_id).single()
  const { data: poAfter } = await service.from('purchase_orders').select('status').eq('id', po.id).single()
  check('GRN keeps a record of what it had; PO reopened', !!g.reversed_at && g.reversed_lines?.[0]?.qty == 10 && poAfter.status === 'accepted', JSON.stringify({ g, poAfter }))
  const again = await admin.rpc('post_grn', { p: { po_id: po.id, lines: [{ po_line_id: pl.id, qty: 10 }] } })
  check('goods can be received again after the reversal', !again.error, again.error?.message)
  const twice = await admin.rpc('reverse_grn', { p_grn: grn.grn_id, p_reason: 'again' })
  check('a GRN cannot be reversed twice', !!twice.error)
}

console.log(failures ? `\n${failures} FAILED` : '\nAll correction tests passed')
process.exit(failures ? 1 : 0)
