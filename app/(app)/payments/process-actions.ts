'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { sendReceipt } from '@/lib/payments'
import { isKenyanMobile, normalizePhone } from '@/lib/phone'
import { productLabel } from '@/lib/sku'
import { UNKNOWN_NAME } from '@/lib/shop/notes'
import { sendStkPrompt } from './stk-actions'

export type SaleProduct = { id: string; label: string; price: number; stock: boolean; available: number }

// Products for the Process payment popup: what can be sold, its price and what is in stock.
export async function saleProducts(): Promise<SaleProduct[]> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return []
  const supabase = await createClient()
  const [{ data: products }, { data: stock }] = await Promise.all([
    supabase.from('products').select('id, name, pack_size, sell_price, type').eq('active', true).order('line').order('name').order('pack_size'),
    supabase.from('v_stock').select('product_id, available'),
  ])
  const avail = new Map((stock ?? []).map((s) => [s.product_id, Number(s.available)]))
  return (products ?? []).map((p) => ({
    id: p.id, label: productLabel(p), price: Number(p.sell_price), stock: p.type === 'stock', available: avail.get(p.id) ?? 0,
  }))
}

export type SaleState = {
  ok?: string; error?: string
  kind?: 'prompt' | 'paid'
  receiptNo?: string
  stkId?: string; invoiceId?: string; paymentId?: string; soId?: string; total?: number
} | null

// Process payment: customer (found by phone, or created), the products and quantities → a sale that is
// delivered at once (stock goes down), then paid by an M-Pesa prompt to a phone, with the code of a
// payment already made to the paybill, or in cash (Admin only, SOP 3).
export async function processSale(_: SaleState, f: FormData): Promise<SaleState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const name = String(f.get('full_name') ?? '').trim().replace(/\s+/g, ' ')
  const phone = normalizePhone(String(f.get('phone') ?? ''))
  const email = String(f.get('email') ?? '').trim().toLowerCase()
  const chosen = f.get('method')
  const method = chosen === 'code' || chosen === 'cash' ? chosen : 'prompt'
  if (method === 'cash' && me.role !== 'admin') return { error: 'Cash payments need Admin approval (SOP 3).' }
  const code = String(f.get('mpesa_code') ?? '').trim().toUpperCase()
  const promptPhone = normalizePhone(String(f.get('prompt_phone') ?? '') || String(f.get('phone') ?? ''))
  let lines: { product_id: string; qty: number }[]
  try { lines = JSON.parse(String(f.get('lines') ?? '[]')) } catch { return { error: 'The products could not be read.' } }
  lines = lines.filter((l) => l.product_id).map((l) => ({ product_id: l.product_id, qty: Number(l.qty) }))

  if (!name && method !== 'code') return { error: 'Enter the customer’s name.' }
  if (!isKenyanMobile(phone)) return { error: 'Enter the customer’s phone number, e.g. 07XX XXX XXX.' }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'That email address does not look right.' }
  if (!lines.length) return { error: 'Add at least one product.' }
  if (lines.some((l) => !(l.qty > 0))) return { error: 'Every product needs a quantity above 0.' }
  if (method === 'code' && !/^[A-Z0-9]{10}$/.test(code)) return { error: 'Enter the 10-character M-Pesa code from the customer’s message.' }
  if (method === 'prompt' && !isKenyanMobile(promptPhone)) return { error: 'Enter the Safaricom number to prompt.' }

  const supabase = await createClient()

  // The payment with this code, if Safaricom has already reported it: then it is used, not recorded again.
  let arrived: { id: string; amount: number; payer_name: string | null } | null = null
  // Check before saving anything, so a mistake never leaves a half-made sale behind.
  if (method === 'code') {
    const [{ data: used }, { data: st }] = await Promise.all([
      supabase.from('payments').select('id, amount, payer_name, match_status').eq('mpesa_trans_id', code).limit(1).maybeSingle(),
      supabase.from('settings').select('paybill_auto_at').eq('id', 1).single(),
    ])
    if (used?.match_status === 'unmatched') arrived = used
    else if (used) return { error: `M-Pesa code ${code} has already been used.` }
    const { data: claimed } = await supabase.from('payment_codes').select('id').eq('code', code).eq('status', 'pending').limit(1).maybeSingle()
    if (claimed) return { error: `M-Pesa code ${code} belongs to a website order. Confirm it under Payments > To confirm.` }
    if (!arrived && st?.paybill_auto_at) return { error: `No payment with code ${code} has reached our Paybill. Check the code, or try again in a minute.` }
  }
  const ids = [...new Set(lines.map((l) => l.product_id))]
  const [{ data: prods }, { data: stock }] = await Promise.all([
    supabase.from('products').select('id, name, pack_size, type, active, sell_price').in('id', ids),
    supabase.from('v_stock').select('product_id, available').in('product_id', ids),
  ])
  const avail = new Map((stock ?? []).map((s) => [s.product_id, Number(s.available)]))
  const byId = new Map((prods ?? []).map((p) => [p.id, p]))
  const wanted = new Map<string, number>()
  for (const l of lines) wanted.set(l.product_id, (wanted.get(l.product_id) ?? 0) + l.qty)
  for (const [id, qty] of wanted) {
    const p = byId.get(id)
    if (!p || !p.active) return { error: 'One of the products is no longer for sale.' }
    const have = avail.get(id) ?? 0
    if (p.type === 'stock' && qty > have) {
      return { error: `Only ${have.toLocaleString()} × ${productLabel(p)} in stock. Add stock in Inventory first, or lower the quantity.` }
    }
  }

  const due = lines.reduce((s, l) => s + l.qty * Number(byId.get(l.product_id)!.sell_price), 0)
  if (arrived && Number(arrived.amount) < due) return { error: `Code ${code} paid KES ${Number(arrived.amount).toLocaleString()}, but this sale is KES ${due.toLocaleString()}.` }

  // Customer: the one with this phone, or a new one. A Paybill customer's name comes from the payment.
  let customerId: string
  const { data: existing } = await supabase.from('customers').select('id, email, active').eq('phone', phone).order('created_at').limit(1).maybeSingle()
  if (existing) {
    if (!existing.active) return { error: 'The customer with this phone number is inactive. Reactivate them under Customers first.' }
    customerId = existing.id
    if (email && email !== existing.email) await supabase.from('customers').update({ email }).eq('id', customerId)
  } else {
    const { data: c, error } = await supabase.from('customers').insert({ full_name: name || arrived?.payer_name || UNKNOWN_NAME, phone, email: email || null }).select('id').single()
    if (error) return { error: friendly(error) }
    customerId = c.id
  }

  // The sale: order + invoice, then delivered (stock out) since the goods are handed over now.
  const { data: sale, error: saleErr } = await supabase.rpc('create_sales_order', {
    p: {
      customer_id: customerId, notes: 'Sold through Process payment',
      lines: lines.map((l) => ({ product_id: l.product_id, qty: l.qty, unit_price: null, discount: 0, description: productLabel(byId.get(l.product_id)!) })),
    },
  })
  if (saleErr) return { error: friendly(saleErr) }
  const { so_id: soId, invoice_id: invoiceId, invoice_no: invoiceNo } = sale as { so_id: string; invoice_id: string; invoice_no: string }
  const refresh = () => {
    for (const p of ['/payments', '/invoices', '/sales-orders', '/inventory', '/dashboard', '/customers']) revalidatePath(p)
  }
  const { error: delErr } = await supabase.rpc('deliver_so', { p_so: soId })
  if (delErr) { refresh(); return { error: `The sale was saved, but taking the stock out failed: ${friendly(delErr)}`, soId, invoiceId } }

  const { data: inv } = await supabase.from('v_invoice_balance').select('balance').eq('id', invoiceId).single()
  const owed = Math.round(Number(inv?.balance ?? 0) * 100) / 100

  if (method !== 'prompt') {
    const { data: pay, error } = arrived ? { data: arrived, error: null } : await supabase.from('payments').insert({
      source: 'manual', amount: owed,
      ...(method === 'cash'
        ? { method: 'cash', reference: `CASH-${invoiceNo}` }
        : { method: 'mpesa', mpesa_trans_id: code }),
      bill_ref: invoiceNo,
      payer_name: name || null, msisdn: phone, received_at: new Date().toISOString(),
    }).select('id').single()
    if (error) { refresh(); return { error: `The sale was saved, but the payment was not: ${friendly(error)}`, soId, invoiceId } }
    const { error: aErr } = await supabase.rpc('apply_payment', { p_payment: pay.id, p_invoice: invoiceId })
    const { data: receipt } = aErr ? { data: null } : await supabase.rpc('create_receipt', { p_payment: pay.id })   // numbered by the system
    if (!aErr) await sendReceipt(supabase, pay.id)
    refresh()
    return aErr
      ? { error: `Payment recorded but not matched to the sale: ${friendly(aErr)}`, soId, invoiceId, paymentId: pay.id }
      : { ok: 'Paid.', kind: 'paid', soId, invoiceId, paymentId: pay.id, total: owed, receiptNo: receipt?.receipt_no }
  }

  // M-Pesa prompt for what is owed on the new invoice (the same prompt as everywhere else).
  const fd = new FormData()
  fd.set('invoice_id', invoiceId)
  fd.set('phone', promptPhone)
  const r = await sendStkPrompt(null, fd)
  refresh()
  if (!r?.id) return { error: `The sale was saved (${invoiceNo}), but ${r?.error ?? 'the prompt was not sent'}. Use Try again below.`, kind: 'prompt', soId, invoiceId, total: owed }
  return { ok: r.ok, kind: 'prompt', stkId: r.id, soId, invoiceId, total: owed }
}

// The customer who already has this phone number, to fill in their name and email as it is typed.
export async function findCustomer(phoneText: string): Promise<{ full_name: string; email: string | null; customer_no: string } | null> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return null
  const phone = normalizePhone(phoneText)
  if (!isKenyanMobile(phone)) return null
  const { data } = await (await createClient()).from('customers').select('full_name, email, customer_no')
    .eq('phone', phone).eq('active', true).order('created_at').limit(1).maybeSingle()
  return data
}

// Our Paybill, shown beside the M-Pesa code box so staff can tell the customer where to pay.
export async function paybillNumber(): Promise<string | null> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return null
  const { data } = await (await createClient()).from('settings').select('paybill_no').eq('id', 1).single()
  return data?.paybill_no ?? null
}
