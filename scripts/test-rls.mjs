// Role and flow checks against the local Supabase, signing in as each demo user.
// Run: npm run test:rls   (after `supabase db reset`)
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const PASSWORD = 'Terebra123!'
let failures = 0
// Realistic 10-character M-Pesa code
const code = () => 'T' + Math.random().toString(36).slice(2, 11).toUpperCase().padEnd(9, 'X')

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`)
  if (!ok) failures++
}

async function as(role) {
  const sb = createClient(URL, ANON, { auth: { persistSession: false } })
  const { error } = await sb.auth.signInWithPassword({ email: `${role}@terebra.local`, password: PASSWORD })
  if (error) throw new Error(`${role} login failed: ${error.message}`)
  return sb
}

const admin = await as('admin')
const lead = await as('lead')
const viewer = await as('viewer')
const supplier = await as('supplier')
const anon = createClient(URL, ANON, { auth: { persistSession: false } })

// --- Anonymous
{
  const { data } = await anon.from('customers').select('id')
  check('anon sees no customers', (data ?? []).length === 0)
}

// --- Viewer is read-only
{
  const { data } = await viewer.from('customers').select('id')
  check('viewer can read customers', data?.length >= 2)
  const { error } = await viewer.from('customers').insert({ full_name: 'X', phone: '0700000009' })
  check('viewer cannot insert a customer', !!error)
  const { error: e2 } = await viewer.rpc('create_sales_order', { p: {} })
  check('viewer cannot create a sales order', !!e2)
}

// --- Supplier isolation
{
  const { data: c } = await supplier.from('customers').select('id')
  check('supplier sees no customers', (c ?? []).length === 0)
  const { data: inv } = await supplier.from('invoices').select('id')
  check('supplier sees no customer invoices', (inv ?? []).length === 0)
  const { data: p } = await supplier.from('products').select('id')
  check('supplier sees no products (no customer prices)', (p ?? []).length === 0)
  const { data: s } = await supplier.from('suppliers').select('name')
  check('supplier sees only Githae', s?.length === 1 && s[0].name === 'Dr Jack Githae')
}

// --- Lead: customer -> sales order -> invoice (+7 days)
const { data: products } = await lead.from('products').select('id, sku, sell_price')
const tonic = products.find((p) => p.sku === 'HT-TONIC-100')
const { data: cust, error: custErr } = await lead
  .from('customers').insert({ full_name: 'Test Customer', phone: '0799000111' }).select().single()
check('lead creates a customer with CUS- number', !custErr && /^CUS-\d{4}$/.test(cust?.customer_no), custErr?.message)

const stockBefore = (await lead.from('v_stock').select('*').eq('product_id', tonic.id).single()).data
const { data: so, error: soErr } = await lead.rpc('create_sales_order', {
  p: { customer_id: cust.id, lines: [{ product_id: tonic.id, qty: 2 }] },
})
check('lead creates a sales order + invoice', !soErr && /^TB-\d{4}-\d{4}$/.test(so?.invoice_no), soErr?.message)
const { data: inv1 } = await lead.from('invoices').select('*').eq('id', so.invoice_id).single()
const days = (new Date(inv1.due_date) - new Date(inv1.invoice_date)) / 86400000
check('invoice due date is +7 days', days === 7, `${days}`)
check('invoice total = 2 x sell price', Number(inv1.total) === 2 * Number(tonic.sell_price), inv1.total)

const { data: stock } = await lead.from('v_stock').select('*').eq('product_id', tonic.id).single()
check('stock reserved, available = on hand - reserved',
  Number(stock.reserved) - Number(stockBefore.reserved) === 2 && Number(stock.available) === Number(stock.on_hand) - Number(stock.reserved), JSON.stringify(stock))

// --- Lead cannot do Admin things
{
  const { error } = await lead.rpc('void_invoice', { p_invoice: so.invoice_id, p_reason: 'test' })
  check('lead cannot void', !!error)
  const { error: e2 } = await lead.from('invoices').update({ status: 'void', void_reason: 'x' }).eq('id', so.invoice_id)
  check('lead cannot void by direct update', !!e2)
  const { data: e3 } = await lead.from('products').update({ sell_price: 1 }).eq('id', tonic.id).select()
  check('lead cannot change prices', (e3 ?? []).length === 0)
  const { error: e4 } = await lead.from('stock_movements')
    .insert({ product_id: tonic.id, qty: 5, type: 'adjustment', reason: 'x' })
  check('lead cannot adjust stock', !!e4)
  const { error: e5 } = await lead.from('customers')
    .insert({ full_name: 'Y', phone: '0700000010', is_manual: true, manual_reason: 'old' })
  check('lead cannot make manual entries', !!e5)
}

// --- Payments: exact match, duplicate guard, part payment, unmatched
{
  const transId = code()
  const { data: pay, error } = await lead.from('payments').insert({
    source: 'manual', method: 'mpesa', mpesa_trans_id: transId, amount: 500,
    bill_ref: so.invoice_no.toLowerCase().replace('-', ' - '), msisdn: '254799000111',
  }).select().single()
  check('lead records a payment', !error, error?.message)
  const { data: st } = await lead.rpc('match_payment', { p_payment: pay.id })
  check('payment matches invoice number (case/space insensitive)', st === 'matched', st)
  const { data: inv2 } = await lead.from('invoices').select('status, amount_paid').eq('id', so.invoice_id).single()
  check('part payment -> part_paid, balance correct', inv2.status === 'part_paid' && Number(inv2.amount_paid) === 500, JSON.stringify(inv2))

  const { error: dup } = await lead.from('payments').insert({ source: 'mpesa', mpesa_trans_id: transId, amount: 500 })
  check('duplicate M-Pesa code is rejected', !!dup)

  const { data: p2 } = await lead.from('payments').insert({
    source: 'manual', method: 'bank', reference: 'EFT-1', amount: 1000, bill_ref: 'nonsense',
  }).select().single()
  const { error: cashErr } = await lead.from('payments').insert({ source: 'manual', method: 'cash', reference: 'R1', amount: 10 })
  check('lead cannot record cash (SOP: Admin approval)', !!cashErr)
  const { error: allocErr } = await lead.from('payment_allocations').insert({ payment_id: p2.id, invoice_id: so.invoice_id, amount: 1 })
  check('lead cannot write allocations directly', !!allocErr)
  const { data: st2 } = await lead.rpc('match_payment', { p_payment: p2.id })
  check('wrong reference -> unmatched', st2 === 'unmatched', st2)
  await lead.rpc('apply_payment', { p_payment: p2.id, p_invoice: so.invoice_id })
  const { data: inv3 } = await lead.from('invoices').select('status').eq('id', so.invoice_id).single()
  check('manual match pays the invoice', inv3.status === 'paid', inv3.status)
  const { data: credit } = await lead.from('v_customer_balance').select('credit_available').eq('customer_id', cust.id).single()
  check('overpayment becomes customer credit (300)', Number(credit.credit_available) === 300, JSON.stringify(credit))

  const { data: so2 } = await lead.rpc('create_sales_order', {
    p: { customer_id: cust.id, lines: [{ product_id: tonic.id, qty: 1 }] },
  })
  const { data: inv4 } = await lead.from('invoices').select('amount_paid, status').eq('id', so2.invoice_id).single()
  check('credit applies to the next invoice', Number(inv4.amount_paid) === 300 && inv4.status === 'part_paid', JSON.stringify(inv4))
}

// --- Delivery lowers stock and releases reservation
{
  const before = (await lead.from('v_stock').select('on_hand').eq('product_id', tonic.id).single()).data
  const { error } = await lead.rpc('deliver_so', { p_so: so.so_id })
  const after = (await lead.from('v_stock').select('on_hand, reserved').eq('product_id', tonic.id).single()).data
  check('delivery lowers on hand by 2', !error && Number(before.on_hand) - Number(after.on_hand) === 2, error?.message)
}

// --- Admin void keeps numbering gapless
{
  const { data: c2 } = await admin.from('customers').insert({ full_name: 'Void Test', phone: '0711000222' }).select().single()
  const { data: a } = await admin.rpc('create_sales_order', { p: { customer_id: c2.id, lines: [{ product_id: tonic.id, qty: 1 }] } })
  const { error } = await admin.rpc('void_invoice', { p_invoice: a.invoice_id, p_reason: 'test void' })
  check('admin voids an unpaid invoice', !error, error?.message)
  const { data: b } = await admin.rpc('create_sales_order', { p: { customer_id: c2.id, lines: [{ product_id: tonic.id, qty: 1 }] } })
  const n = (no) => Number(no.split('-').pop())
  check('invoice numbers stay gapless after a void', n(b.invoice_no) === n(a.invoice_no) + 1, `${a.invoice_no} -> ${b.invoice_no}`)
  const { error: bad } = await lead.rpc('create_sales_order', { p: { customer_id: c2.id, lines: [{ product_id: tonic.id, qty: 0 }] } })
  const { data: c } = await admin.rpc('create_sales_order', { p: { customer_id: c2.id, lines: [{ product_id: tonic.id, qty: 1 }] } })
  check('a failed order does not consume a number', !!bad && n(c.invoice_no) === n(b.invoice_no) + 1, `${b.invoice_no} -> ${c.invoice_no}`)
}

// --- Procure to pay: PO -> supplier accepts -> GRN -> supplier invoice -> approve -> pay
{
  const { data: po } = await lead.from('purchase_orders')
    .insert({ supplier_id: '11111111-1111-1111-1111-111111111111' }).select().single()
  await lead.from('po_lines').insert({ po_id: po.id, product_id: tonic.id, description: 'Tonic Tea 100 g', qty: 10, unit_cost: 350 })
  const { data: hidden } = await supplier.from('purchase_orders').select('id').eq('id', po.id)
  check('supplier cannot see a draft PO', (hidden ?? []).length === 0)
  await lead.rpc('set_po_status', { p_po: po.id, p_status: 'submitted' })
  const { error: e1 } = await supplier.rpc('set_po_status', { p_po: po.id, p_status: 'rejected' })
  check('supplier rejection needs a reason', !!e1)
  const { error: e2 } = await supplier.rpc('set_po_status', { p_po: po.id, p_status: 'accepted' })
  check('supplier accepts the PO', !e2, e2?.message)
  const { error: e3 } = await supplier.from('purchase_orders').update({ total: 1 }).eq('id', po.id).select()
  const { data: same } = await lead.from('purchase_orders').select('total').eq('id', po.id).single()
  check('supplier cannot edit PO fields directly', Number(same.total) === 3500, `${e3?.message} total=${same.total}`)

  const { data: lines } = await lead.from('po_lines').select('id').eq('po_id', po.id)
  const onHand = async () => Number((await lead.from('v_stock').select('on_hand').eq('product_id', tonic.id).single()).data.on_hand)
  const before = await onHand()
  const { error: g } = await lead.rpc('post_grn', { p: { po_id: po.id, lines: [{ po_line_id: lines[0].id, qty: 10 }] } })
  check('GRN raises stock by 10', !g && (await onHand()) - before === 10, g?.message)

  const { data: si, error: siErr } = await supplier.from('supplier_invoices')
    .insert({ po_id: po.id, supplier_ref: 'GTH-001', supplier_id: '11111111-1111-1111-1111-111111111111' }).select().single()
  check('supplier raises an invoice on its PO', !siErr, siErr?.message)
  const { error: over } = await supplier.from('supplier_invoice_lines')
    .insert({ supplier_invoice_id: si.id, po_line_id: lines[0].id, description: 'x', qty: 11, unit_cost: 350 })
  check('supplier cannot invoice more than ordered', !!over)
  await supplier.from('supplier_invoice_lines')
    .insert({ supplier_invoice_id: si.id, po_line_id: lines[0].id, description: 'x', qty: 8, unit_cost: 9999 })
  const { data: si2 } = await lead.from('supplier_invoices').select('total').eq('id', si.id).single()
  check('supplier invoice uses PO cost, lower qty (8 x 350)', Number(si2.total) === 2800, si2.total)

  const { error: payEarly } = await lead.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 100 })
  check('cannot pay before approval', !!payEarly)
  await lead.rpc('set_supplier_invoice_status', { p_id: si.id, p_status: 'approved' })
  await lead.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 1000, reference: 'EFT1' })
  const { data: si3 } = await supplier.from('supplier_invoices').select('status, amount_paid').eq('id', si.id).single()
  check('supplier sees part payment', si3?.status === 'part_paid' && Number(si3.amount_paid) === 1000, JSON.stringify(si3))
}

// --- Milestone 2 rules
{
  const mixName = `Test Mix ${Date.now()}`
  const { data: c3, error: phoneErr } = await lead.from('customers')
    .insert({ full_name: 'Phone Format', phone: '0722 333 444' }).select().single()
  check('phone stored in M-Pesa format (2547…)', !phoneErr && c3?.phone === '254722333444', phoneErr?.message ?? c3?.phone)
  const { error: badPhone } = await lead.from('customers').insert({ full_name: 'Bad', phone: '12345' })
  check('non-Kenyan phone is rejected', !!badPhone)
  const { error: del } = await admin.from('customers').delete().eq('id', c3.id).select()
  const { data: still } = await admin.from('customers').select('id').eq('id', c3.id)
  check('customers cannot be deleted (even by Admin)', still?.length === 1, del?.message)

  const { error: price } = await lead.rpc('create_sales_order', {
    p: { customer_id: c3.id, lines: [{ product_id: tonic.id, qty: 1, unit_price: 1 }] },
  })
  check('lead cannot change a catalogue price on an order', !!price)
  const { error: noReason } = await lead.rpc('create_sales_order', {
    p: { customer_id: c3.id, lines: [{ product_id: tonic.id, qty: 1, discount: 50 }] },
  })
  check('a discount needs a reason in the notes', !!noReason)
  const { data: withMix, error: mixErr } = await lead.rpc('create_sales_order', {
    p: { customer_id: c3.id, notes: 'loyal customer', lines: [
      { product_id: tonic.id, qty: 1, discount: 50 },
      { new_mix: { name: mixName, recipe_text: 'ginger 50g' }, qty: 2, unit_price: 800 },
    ] },
  })
  check('order with discount + new custom mix', !mixErr, mixErr?.message)
  const { data: mixRow } = await lead.from('custom_mixes').select('customer_id').eq('name', mixName).single()
  check('new custom mix is linked to the customer', mixRow?.customer_id === c3.id)
  const { data: poLine } = await lead.from('po_lines').select('id, purchase_orders(status)').not('so_line_id', 'is', null)
    .ilike('description', `%${mixName}%`).maybeSingle()
  check('custom mix lands on a draft PO to Githae', poLine?.purchase_orders?.status === 'draft', JSON.stringify(poLine))
  const { data: inv5 } = await lead.from('invoices').select('total').eq('id', withMix.invoice_id).single()
  check('invoice total = 600 - 50 + 2 x 800', Number(inv5.total) === 2150, inv5.total)

  const { data: pay } = await lead.from('payments').insert({
    source: 'manual', method: 'mpesa', mpesa_trans_id: code(), amount: 100,
    bill_ref: withMix.invoice_no.replace(/-/g, ''),
  }).select().single()
  const { data: st } = await lead.rpc('match_payment', { p_payment: pay.id })
  check('account number without dashes still matches', st === 'matched', st)

  const { error: cnLead } = await lead.rpc('create_credit_note', { p_invoice: withMix.invoice_id, p_amount: 10, p_reason: 'x' })
  check('lead cannot issue a credit note', !!cnLead)
  const { data: cn, error: cnErr } = await admin.rpc('create_credit_note', { p_invoice: withMix.invoice_id, p_amount: 50, p_reason: 'damaged pack' })
  const { data: inv6 } = await admin.from('invoices').select('credited, status').eq('id', withMix.invoice_id).single()
  check('admin credit note reduces the balance', !cnErr && /^CN-\d{4}-\d{4}$/.test(cn?.cn_no) && Number(inv6.credited) === 50, cnErr?.message)
  const { data: ledger } = await lead.from('v_customer_ledger').select('kind').eq('customer_id', c3.id)
  const kinds = new Set((ledger ?? []).map((l) => l.kind))
  check('statement ledger has invoices, payments and credit notes', kinds.has('invoice') && kinds.has('payment') && kinds.has('credit_note'))
}

// --- Audit
{
  const { data } = await admin.from('audit_log').select('id').eq('table_name', 'invoices').limit(1)
  check('audit log records invoice changes', data?.length === 1)
  const { data: v } = await viewer.from('audit_log').select('id').limit(1)
  check('viewer cannot read the audit log', (v ?? []).length === 0)
}

// --- Patient conditions: medical, so only the patient, admin, lead and care team
{
  const svc = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const [patient, doctor] = await Promise.all([as('patient'), as('doctor')])
  const { data: other, error } = await svc.from('customers').insert({ full_name: 'Other Patient', phone: '0798000222' }).select('id').single()
  if (error) throw error
  const consent_at = new Date().toISOString(), made = [], rxMade = []
  try {
    const { data: theirs, error: tErr } = await svc.from('patient_conditions').insert({ customer_id: other.id, feeling: 'Private to them', consent_at }).select('id').single()
    if (tErr) throw tErr
    const mine = (await patient.from('customers').select('id').single()).data.id
    const before = (await svc.from('customers').select('location, member_discount, credit_balance').eq('id', mine).single()).data
    for (const part of [{ member_discount: 50 }, { credit_balance: 9999 }, { membership_tier: 'gold' }, { loyalty_points: 999 }, { full_name: 'Someone Else' }])
      check(`patient cannot change their own ${Object.keys(part)[0]}`, !!(await patient.from('customers').update(part).eq('id', mine)).error)
    check('patient can change their own location', !(await patient.from('customers').update({ location: 'Thika' }).eq('id', mine)).error
      && (await svc.from('customers').select('location, member_discount').eq('id', mine).single()).data.location === 'Thika')
    await svc.from('customers').update({ location: before.location }).eq('id', mine)
    check('staff can still set a discount', !(await admin.from('customers').update({ member_discount: before.member_discount }).eq('id', mine)).error)
    const add = await patient.from('patient_conditions').insert({ customer_id: mine, feeling: 'RLS test condition', consent_at }).select('id').single()
    if (add.data) made.push(add.data.id)
    check('patient can add their own condition', !add.error, add.error?.message)
    const seen = await patient.from('patient_conditions').select('customer_id')
    check('patient sees only their own conditions', seen.data?.length > 0 && seen.data.every((r) => r.customer_id === mine))
    check('patient cannot add one for someone else', !!(await patient.from('patient_conditions').insert({ customer_id: other.id, feeling: 'Not mine', consent_at })).error)
    check('patient cannot send one already marked as called', !!(await patient.from('patient_conditions').insert({ customer_id: mine, feeling: 'Trick', consent_at, status: 'called', called_at: consent_at })).error)
    const self = await patient.from('patient_conditions').update({ status: 'called', called_at: consent_at }).eq('id', made[0]).select('id')
    check('patient cannot mark their own as called', (self.data ?? []).length === 0)
    for (const [name, sb] of Object.entries({ viewer, supplier, anon })) {
      check(`${name} sees no patient conditions`, ((await sb.from('patient_conditions').select('id')).data ?? []).length === 0)
      check(`${name} cannot mark one as called`, ((await sb.from('patient_conditions').update({ status: 'called', called_at: consent_at }).eq('id', theirs.id).select('id')).data ?? []).length === 0)
    }
    for (const [name, sb] of Object.entries({ admin, lead, doctor })) {
      check(`${name} sees every patient's condition`, (await sb.from('patient_conditions').select('id').in('id', [theirs.id, made[0]])).data?.length === 2)
    }
    check('doctor sees the phone number to call', (await doctor.from('patient_conditions').select('customers(phone)').eq('id', theirs.id).single()).data?.customers?.phone === '254798000222')
    check('doctor cannot rewrite what a patient wrote', !!(await doctor.from('patient_conditions').update({ feeling: 'Changed' }).eq('id', theirs.id)).error)
    const call = await doctor.from('patient_conditions').update({ status: 'called', called_at: consent_at }).eq('id', theirs.id).select('status').single()
    check('doctor can mark one as called', call.data?.status === 'called', call.error?.message)

    // Prescriptions
    const rx = (sb, items, customer = other.id) => sb.rpc('create_prescription', { p_customer: customer, p_note: 'Rest', p_items: items })
    const line = { product_id: tonic.id, dose: '1x3', days: 7, instructions: '' }
    const ok = await rx(doctor, [line]), own = await rx(doctor, [line], mine)
    if (own.data) rxMade.push(own.data)
    check('doctor can prescribe', !ok.error && !own.error, ok.error?.message ?? own.error?.message)
    check('patient sees only their own prescriptions', (await patient.from('prescriptions').select('id').in('id', [ok.data, own.data])).data?.map((r) => r.id).join() === own.data)
    check('patient sees only their own medicines', (await patient.from('prescription_items').select('prescription_id').in('prescription_id', [ok.data, own.data])).data?.every((r) => r.prescription_id === own.data))
    check('a made-up dose is refused', !!(await rx(doctor, [{ ...line, dose: 'lots' }])).error)
    check('a prescription needs a product', !!(await rx(doctor, [])).error)
    for (const [name, sb] of Object.entries({ patient, viewer, supplier, anon })) {
      check(`${name} cannot prescribe`, !!(await rx(sb, [line], mine)).error)
      check(`${name} cannot cancel a prescription`, !!(await sb.rpc('cancel_prescription', { p_id: own.data })).error)
      if (name !== 'patient') check(`${name} sees no prescriptions`, ((await sb.from('prescriptions').select('id')).data ?? []).length === 0)
      check(`${name} cannot place a patient order directly`, !!(await sb.rpc('create_patient_order', { p_customer: mine, p_key: crypto.randomUUID(), p_notes: '', p_items: [{ product_id: tonic.id, qty: 1 }] })).error)
    }
    check('doctor cannot edit a prescription', !!(await doctor.from('prescriptions').update({ note: 'x' }).eq('id', ok.data)).error)
    check('doctor can cancel one', !(await doctor.rpc('cancel_prescription', { p_id: ok.data })).error && !!(await svc.from('prescriptions').select('cancelled_at').eq('id', ok.data).single()).data.cancelled_at)
    const order = async (items) => (await svc.rpc('create_patient_order', { p_customer: other.id, p_key: crypto.randomUUID(), p_notes: '', p_items: items })).error?.message ?? 'accepted'
    check('patient orders refuse bad quantities', (await order([{ product_id: tonic.id, qty: 11 }])).includes('SHOP:quantity') && (await order([{ product_id: tonic.id, qty: 6 }, { product_id: tonic.id, qty: 6 }])).includes('SHOP:quantity') && (await order([{ product_id: tonic.id, qty: 3 }, { product_id: tonic.id, qty: -2 }])).includes('SHOP:quantity'))
    check('patient orders refuse an unknown product and an empty basket', (await order([{ product_id: crypto.randomUUID(), qty: 1 }])).includes('SHOP:unavailable') && (await order([])).includes('SHOP:empty'))
    check('patient cannot read product cost prices', ((await patient.from('products').select('cost_price')).data ?? []).length === 0)
  } finally {
    if (rxMade.length) await svc.from('prescriptions').delete().in('id', rxMade)
    if (made.length) await svc.from('patient_conditions').delete().in('id', made)
    await svc.from('customers').delete().eq('id', other.id)
  }
}

// --- Live M-Pesa keys: only the server reads them, and only developers set them or connect the Paybill
{
  for (const [who, sb] of [['anon', anon], ['viewer', viewer], ['admin', admin]]) {
    const r = await sb.rpc('mpesa_credentials')
    check(`${who} cannot read the M-Pesa keys`, !!r.error && !r.data)
    check(`${who} cannot open the key vault`, !!(await sb.schema('vault').from('decrypted_secrets').select('name')).error)
    check(`${who} cannot set a payer name`, !!(await sb.rpc('set_mpesa_payer_name', { p_code: 'X', p_name: 'X' })).error)
  }
  const svcDb = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  check('the server can read the M-Pesa keys', !(await svcDb.rpc('mpesa_credentials')).error)
  const before = (await svcDb.from('settings').select('paybill_auto_at').eq('id', 1).single()).data.paybill_auto_at
  const r = await admin.from('settings').update({ paybill_auto_at: before ? null : new Date().toISOString() }).eq('id', 1).select('id')
  const after = (await svcDb.from('settings').select('paybill_auto_at').eq('id', 1).single()).data.paybill_auto_at
  check('admin cannot switch the Paybill connection', !!r.error && after === before, r.error?.message)
}

// --- Search, receipts and diet plans (security review, 1 Jan 2027)
{
  const svcDb = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const patient = await as('patient')
  const own = (await patient.from('customers').select('id')).data ?? []
  const q = (sb) => sb.rpc('global_search', { p_query: '07', p_limit: 50 })
  check('anon cannot search', !!(await q(anon)).error)
  const mine = await q(patient)
  check('patient search finds no other customer', !mine.error && mine.data.filter((r) => r.kind === 'customer').every((r) => r.id === own[0]?.id), mine.error?.message)
  check('supplier search finds no customers', !((await q(supplier)).data ?? []).some((r) => r.kind === 'customer'))
  check('admin search still finds customers', ((await q(admin)).data ?? []).some((r) => r.kind === 'customer'))
  const pay = (await svcDb.from('payments').select('id').limit(1).single()).data.id
  for (const [who, sb] of [['anon', anon], ['patient', patient], ['viewer', viewer]]) check(`${who} cannot issue a receipt`, !!(await sb.rpc('create_receipt', { p_payment: pay })).error)
  const plan = { customer_id: own[0].id, title: 'Access test' }
  check('viewer cannot write a diet plan', !!(await viewer.from('diet_plans').insert(plan)).error)
  check('patient cannot write a diet plan', !!(await patient.from('diet_plans').insert(plan)).error)
  const made = await admin.from('diet_plans').insert(plan).select('id').single()
  check('admin can write a diet plan', !made.error, made.error?.message)
  if (made.data) {
    check('patient reads their own diet plan', (await patient.from('diet_plans').select('id').eq('id', made.data.id)).data?.length === 1)
    await svcDb.from('diet_plans').delete().eq('id', made.data.id)
  }
}

// --- Portal: M-Pesa prompts and paid appointments
{
  const svcDb = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const patient = await as('patient')
  const me = (await patient.from('customers').select('id')).data[0].id
  const { data: other } = await svcDb.from('customers').select('id').neq('id', me).limit(1).single()
  const at = new Date(Date.now() + 3 * 86_400_000).toISOString()
  const args = { p_customer: me, p_key: crypto.randomUUID(), p_practitioner: 'Dr Githae', p_mode: 'phone', p_at: at, p_notes: 'Access test' }
  check('patient cannot call the booking function directly', !!(await patient.rpc('book_appointment', args)).error)
  check('patient cannot reserve a prompt directly', !!(await patient.rpc('claim_portal_prompt', { p_customer: me, p_invoice: me, p_phone: '254711000001' })).error)
  await svcDb.from('appointments').update({ status: 'cancelled' }).eq('customer_id', me).eq('status', 'awaiting_payment')
  await svcDb.from('stk_requests').update({ created_at: '2026-12-01T00:00:00Z' }).eq('customer_id', me)
  const inv = (await svcDb.rpc('book_appointment', args)).data
  check('booking twice with one key gives one booking', !!inv && (await svcDb.rpc('book_appointment', args)).data === inv)
  check('someone else cannot reuse the key', (await svcDb.rpc('book_appointment', { ...args, p_customer: other.id })).error?.message.includes('BOOK:not_found'))
  check('a past date is refused', (await svcDb.rpc('book_appointment', { ...args, p_key: crypto.randomUUID(), p_at: '2026-01-01T09:00:00Z' })).error?.message.includes('BOOK:date'))
  const phone = '2547' + String(Date.now()).slice(-8)
  const claim = (customer) => svcDb.rpc('claim_portal_prompt', { p_customer: customer, p_invoice: inv, p_phone: phone })
  check("a patient cannot pay-prompt another patient's invoice", (await claim(other.id)).error?.message.includes('PAY:not_found'))
  const both = await Promise.all([claim(me), claim(me)])
  check('two taps make one prompt', both.filter((r) => !r.error).length === 1 && both.some((r) => r.error?.message.includes('PAY:waiting')), both.map((r) => r.error?.message))
  const { data: visit } = await svcDb.from('appointments').select('id, so_id, status').eq('customer_id', me).order('created_at', { ascending: false }).limit(1).single()
  check('an unpaid appointment waits for payment', visit.status === 'awaiting_payment')
  await svcDb.rpc('cancel_sales_order', { p_so: visit.so_id, p_reason: 'access test' })
  check('an unpaid booking that is cancelled frees the appointment', (await svcDb.from('appointments').select('status').eq('id', visit.id).single()).data.status === 'cancelled')
}

// --- Customer journey (plan of 31 Dec 2026): who may read health details, and the clinic-first block
{
  const svcDb = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const patient = await as('patient'), doctor = await as('doctor')
  const me = (await patient.from('customers').select('id')).data[0].id
  await svcDb.from('health_profiles').upsert({ customer_id: me }, { onConflict: 'customer_id' })
  const sees = async (sb) => ((await sb.from('health_profiles').select('id').eq('customer_id', me)).data ?? []).length
  check('the doctor reads health profiles, the viewer does not', await sees(doctor) === 1 && await sees(viewer) === 0)
  check('patient, viewer and anon cannot read the clinic-first list', (await Promise.all([patient, viewer, anon].map(async (sb) => ((await sb.from('care_rules').select('id')).data ?? []).length))).every((n) => n === 0))
  const { data: made } = await svcDb.from('patient_conditions').insert({ customer_id: me, feeling: 'Access test', consent_at: new Date().toISOString(), warning_signs: ['Access test'] }).select('id').single()
  const blocked = async () => (await svcDb.rpc('clinic_first', { p_customer: me })).data
  check('a ticked warning sign blocks orders', await blocked() === true)
  await patient.from('patient_conditions').update({ cleared_at: new Date().toISOString() }).eq('id', made.id)
  check('a patient cannot clear their own warning sign', await blocked() === true)
  check('a patient cannot ask about another customer', !!(await patient.rpc('clinic_first', { p_customer: me })).error)
  await doctor.from('patient_conditions').update({ cleared_at: new Date().toISOString() }).eq('id', made.id)
  check('the doctor can clear it', await blocked() === false)
  check('a patient cannot rewrite what they told us', !!(await patient.from('patient_conditions').update({ feeling: 'changed' }).eq('id', made.id)).error)
  await svcDb.from('patient_conditions').delete().eq('id', made.id)
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
