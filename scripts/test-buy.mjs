// Milestones 4 and 5 against the LOCAL stack, signing in as each demo user:
// PO → supplier accepts → GRN raises stock → supplier invoices (upload) → approve → pay;
// isolation between suppliers, stock adjustments, opening-balance import.
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!/127\.0\.0\.1|localhost/.test(URL)) throw new Error('Refusing to run against a non-local database')
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const service = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
let failures = 0
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`); if (!ok) failures++ }
async function as(role) {
  const sb = createClient(URL, ANON, { auth: { persistSession: false } })
  const { error } = await sb.auth.signInWithPassword({ email: `${role}@terebra.local`, password: 'Terebra123!' })
  if (error) throw new Error(`${role} login failed: ${error.message}`)
  return sb
}
const [admin, lead, viewer, supplier] = await Promise.all(['admin', 'lead', 'viewer', 'supplier'].map(as))
const GITHAE = '11111111-1111-1111-1111-111111111111'
const stockOf = async (id) => Number((await lead.from('v_stock').select('on_hand').eq('product_id', id).single()).data.on_hand)

// A second supplier whose data Githae must never see
const { data: other } = await lead.from('suppliers').insert({ name: `Other Supplier ${Date.now()}`, email: 'other@example.com' }).select().single()
check('lead can add a supplier', !!other)
const { data: tea } = await lead.from('products').select('id, cost_price').eq('sku', 'HT-TONIC-100').single()
const { data: flour } = await lead.from('products').select('id').eq('type', 'stock').neq('id', tea.id).limit(1).single()

// --- Purchase order
const { error: vErr } = await viewer.rpc('save_purchase_order', { p: { supplier_id: GITHAE, lines: [{ product_id: tea.id, qty: 5 }] } })
check('viewer cannot create a PO', !!vErr)
const { data: po, error: poErr } = await lead.rpc('save_purchase_order', {
  p: { supplier_id: GITHAE, required_date: '2026-12-31', notes: 'test', lines: [{ product_id: tea.id, qty: 10, unit_cost: 150 }, { product_id: flour.id, qty: 4 }] },
})
check('lead creates a PO with lines in one call', !poErr && po?.po_no?.startsWith('PO-'), poErr?.message)
const { data: poRow } = await lead.from('purchase_orders').select('total, status').eq('id', po.id).single()
check('PO total is the sum of its lines', Number(poRow.total) === 10 * 150 + 4 * Number((await lead.from('products').select('cost_price').eq('id', flour.id).single()).data.cost_price), JSON.stringify(poRow))
const { data: edited, error: editErr } = await lead.rpc('save_purchase_order', { p: { id: po.id, supplier_id: GITHAE, lines: [{ product_id: tea.id, qty: 12, unit_cost: 150 }] } })
const { count: lineCount } = await lead.from('po_lines').select('id', { count: 'exact', head: true }).eq('po_id', po.id)
check('draft PO can be edited (lines replaced)', !editErr && edited.id === po.id && lineCount === 1, editErr?.message ?? `lines=${lineCount}`)
const { data: draftSeen } = await supplier.from('purchase_orders').select('id').eq('id', po.id)
check('supplier cannot see a draft PO', (draftSeen ?? []).length === 0)

const { error: subErr } = await lead.rpc('set_po_status', { p_po: po.id, p_status: 'submitted' })
check('lead sends the PO', !subErr, subErr?.message)
const { error: reEdit } = await lead.rpc('save_purchase_order', { p: { id: po.id, supplier_id: GITHAE, lines: [{ product_id: tea.id, qty: 1 }] } })
check('a sent PO can no longer be edited', !!reEdit)
const { error: leadAccept } = await lead.rpc('set_po_status', { p_po: po.id, p_status: 'accepted' })
check('lead cannot accept on the supplier\'s behalf', !!leadAccept)
const { data: poLines } = await supplier.from('po_lines').select('id, qty, unit_cost').eq('po_id', po.id)
check('supplier sees the sent PO lines', poLines?.length === 1)
const { error: earlyInv } = await supplier.rpc('submit_supplier_invoice', { p: { po_id: po.id, supplier_ref: 'EARLY', lines: [{ po_line_id: poLines[0].id, qty: 1 }] } })
check('supplier cannot invoice before accepting', !!earlyInv)
const { error: accErr } = await supplier.rpc('set_po_status', { p_po: po.id, p_status: 'accepted' })
check('supplier accepts the PO', !accErr, accErr?.message)
const { error: skip } = await supplier.rpc('set_po_status', { p_po: po.id, p_status: 'received' })
check('supplier cannot mark goods received', !!skip)

// Another supplier's PO stays hidden from Githae
const { data: po2 } = await lead.rpc('save_purchase_order', { p: { supplier_id: other.id, lines: [{ product_id: tea.id, qty: 1 }] } })
await lead.rpc('set_po_status', { p_po: po2.id, p_status: 'submitted' })
const { data: leak } = await supplier.from('purchase_orders').select('id').eq('id', po2.id)
check('supplier cannot see another supplier\'s PO', (leak ?? []).length === 0)
const { error: crossAccept } = await supplier.rpc('set_po_status', { p_po: po2.id, p_status: 'accepted' })
check('supplier cannot accept another supplier\'s PO', !!crossAccept)
const { data: otherSup } = await supplier.from('suppliers').select('id').eq('id', other.id)
check('supplier cannot see other suppliers', (otherSup ?? []).length === 0)

// --- Goods received
const before = await stockOf(tea.id)
const { error: overGrn } = await lead.rpc('post_grn', { p: { po_id: po.id, lines: [{ po_line_id: poLines[0].id, qty: 13 }] } })
check('cannot receive more than ordered', !!overGrn)
const { error: supGrn } = await supplier.rpc('post_grn', { p: { po_id: po.id, lines: [{ po_line_id: poLines[0].id, qty: 1 }] } })
check('supplier cannot post a GRN', !!supGrn)
const { data: grn, error: grnErr } = await lead.rpc('post_grn', { p: { po_id: po.id, lines: [{ po_line_id: poLines[0].id, qty: 8 }], notes: 'DN 4411' } })
check('lead receives part of the PO', !grnErr && grn.grn_no.startsWith('GRN-'), grnErr?.message)
check('GRN raises stock', (await stockOf(tea.id)) === before + 8, `${before} -> ${await stockOf(tea.id)}`)
const { data: grnSeen } = await supplier.from('goods_received').select('id')
check('supplier cannot read GRNs', (grnSeen ?? []).length === 0)

// --- Supplier invoice with an uploaded document
const pdf = new Blob(['%PDF-1.4\n% test\n'], { type: 'application/pdf' })
const { error: upOwn } = await supplier.storage.from('supplier-invoices').upload(`${GITHAE}/t-${Date.now()}.pdf`, pdf, { contentType: 'application/pdf' })
check('supplier uploads to their own folder', !upOwn, upOwn?.message)
const { error: upOther } = await supplier.storage.from('supplier-invoices').upload(`${other.id}/t-${Date.now()}.pdf`, pdf, { contentType: 'application/pdf' })
check('supplier cannot upload to another supplier\'s folder', !!upOther)
const otherPath = `${other.id}/secret-${Date.now()}.pdf`
await service.storage.from('supplier-invoices').upload(otherPath, pdf, { contentType: 'application/pdf' })
const { data: peek } = await supplier.storage.from('supplier-invoices').download(otherPath)
check('supplier cannot read another supplier\'s documents', !peek)
const { data: staffPeek } = await lead.storage.from('supplier-invoices').download(otherPath)
check('staff can read supplier documents', !!staffPeek)

const { error: overInv } = await supplier.rpc('submit_supplier_invoice', { p: { po_id: po.id, supplier_ref: 'GH-1', lines: [{ po_line_id: poLines[0].id, qty: 13 }] } })
check('supplier cannot invoice more than ordered', !!overInv)
const { data: si, error: siErr } = await supplier.rpc('submit_supplier_invoice', {
  p: { po_id: po.id, supplier_ref: 'GH-1', pdf_url: `${GITHAE}/x.pdf`, lines: [{ po_line_id: poLines[0].id, qty: 12, unit_cost: 999 }] },
})
check('supplier raises an invoice against the PO', !siErr && si.inv_no.startsWith('SI-'), siErr?.message)
const { data: siRow } = await lead.from('supplier_invoices').select('total, status, due_date, invoice_date').eq('id', si.id).single()
check('supplier cannot change the PO price (total uses PO cost)', Number(siRow.total) === 12 * 150, JSON.stringify(siRow))
check('due date follows supplier terms', siRow.due_date > siRow.invoice_date, JSON.stringify(siRow))
const { error: dupInv } = await supplier.rpc('submit_supplier_invoice', { p: { po_id: po.id, supplier_ref: 'GH-2', lines: [{ po_line_id: poLines[0].id, qty: 1 }] } })
check('the same PO line cannot be invoiced twice', !!dupInv)
const { error: supApprove } = await supplier.rpc('set_supplier_invoice_status', { p_id: si.id, p_status: 'approved' })
check('supplier cannot approve their own invoice', !!supApprove)
const { error: payEarly } = await lead.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 100, reference: 'X' })
check('cannot pay an invoice before approval', !!payEarly)

const { error: dispErr } = await lead.rpc('set_supplier_invoice_status', { p_id: si.id, p_status: 'disputed', p_reason: 'Only 8 received' })
check('lead disputes with a reason', !dispErr, dispErr?.message)
const { error: apprErr } = await lead.rpc('set_supplier_invoice_status', { p_id: si.id, p_status: 'approved' })
check('lead approves after checking', !apprErr, apprErr?.message)
const { error: overPay } = await lead.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 999999, reference: 'X' })
check('cannot pay more than owed', !!overPay)
await lead.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 800, method: 'bank', reference: 'EFT-1' })
const { data: part } = await lead.from('supplier_invoices').select('status, amount_paid').eq('id', si.id).single()
check('part payment updates status', part.status === 'part_paid' && Number(part.amount_paid) === 800, JSON.stringify(part))
await lead.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 1000, method: 'bank', reference: 'EFT-2' })
const { data: paid } = await lead.from('supplier_invoices').select('status').eq('id', si.id).single()
check('full payment marks it paid', paid.status === 'paid', paid.status)
const { data: supPays } = await supplier.from('supplier_payments').select('amount').eq('supplier_invoice_id', si.id)
check('supplier sees payments made to them', supPays?.length === 2)
const { error: vPay } = await viewer.from('supplier_payments').insert({ supplier_invoice_id: si.id, amount: 1, reference: 'X' })
check('viewer cannot record supplier payments', !!vPay)

// --- Stock adjustments (Admin only)
const { error: leadAdj } = await lead.from('stock_movements').insert({ product_id: tea.id, qty: -1, type: 'adjustment', reason: 'x' })
check('lead cannot adjust stock', !!leadAdj)
const s0 = await stockOf(tea.id)
const { error: adj } = await admin.from('stock_movements').insert({ product_id: tea.id, qty: -2, type: 'adjustment', reason: 'damaged', is_manual: true, manual_reason: 'damaged' })
check('admin adjusts stock with a reason', !adj && (await stockOf(tea.id)) === s0 - 2, adj?.message)

// --- Opening balance import
const phone = '0722' + String(Date.now()).slice(-6)
const { data: dry } = await admin.rpc('import_opening', { p_kind: 'customers', p_rows: [{ full_name: 'Import One', phone }], p_dry_run: true })
const { count: afterDry } = await admin.from('customers').select('id', { count: 'exact', head: true }).eq('phone', '254' + phone.slice(1))
check('import check saves nothing', dry?.ok === 1 && !dry.saved && afterDry === 0, JSON.stringify(dry))
const { data: bad } = await admin.rpc('import_opening', { p_kind: 'customers', p_rows: [{ full_name: 'Import Two', phone: '0733' + String(Date.now()).slice(-6) }, { full_name: 'Bad', phone: '123' }], p_dry_run: false })
const { count: afterBad } = await admin.from('customers').select('id', { count: 'exact', head: true }).eq('full_name', 'Import Two')
check('one bad row saves nothing and names the row', bad?.errors?.length === 1 && bad.errors[0].row === 2 && afterBad === 0, JSON.stringify(bad))
const { data: saved } = await admin.rpc('import_opening', { p_kind: 'customers', p_rows: [{ full_name: 'Import One', phone }], p_dry_run: false })
check('valid import is saved', saved?.saved === true)
const { data: invImp } = await admin.rpc('import_opening', { p_kind: 'invoices', p_rows: [{ customer: phone, amount: '4500', invoice_date: '2026-11-01', due_date: '2026-11-08', reference: 'OLD-1' }], p_dry_run: false })
const { data: impInv } = await admin.from('v_invoice_balance').select('balance, status').eq('phone', '254' + phone.slice(1)).single()
check('opening invoice imported as overdue with its balance', invImp?.saved && Number(impInv?.balance) === 4500 && impInv.status === 'overdue', JSON.stringify({ invImp, impInv }))
const { data: stockImp } = await admin.rpc('import_opening', { p_kind: 'stock', p_rows: [{ sku: 'nope', qty: '5' }], p_dry_run: true })
check('unknown SKU is reported', stockImp?.errors?.length === 1)
const { error: leadImp } = await lead.rpc('import_opening', { p_kind: 'customers', p_rows: [{ full_name: 'x', phone }], p_dry_run: true })
check('lead cannot import', !!leadImp)
const { data: supImp } = await admin.rpc('import_opening', { p_kind: 'supplier_balances', p_rows: [{ supplier: other.name, amount: '12000', supplier_ref: 'OB-1' }], p_dry_run: false })
const { data: bal } = await lead.from('v_supplier_balance').select('balance').eq('supplier_id', other.id).single()
check('supplier opening balance imported', supImp?.saved && Number(bal.balance) === 12000, JSON.stringify({ supImp, bal }))

console.log(failures ? `\n${failures} check(s) failed` : '\nAll buy and stock checks passed')
process.exit(failures ? 1 : 0)
