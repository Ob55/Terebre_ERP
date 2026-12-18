'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { mpesaConfigured, stkPush, stkStatus } from '@/lib/mpesa/daraja'
import { recordStkOutcome } from '@/lib/mpesa/stk'
import { sendReceipt } from '@/lib/payments'
import { isKenyanMobile, normalizePhone } from '@/lib/phone'
import type { ActionState } from '@/lib/types'

function refresh(invoiceId?: string | null, customerId?: string | null) {
  if (invoiceId) revalidatePath(`/invoices/${invoiceId}`)
  if (customerId) revalidatePath(`/customers/${customerId}`)
  revalidatePath('/payments'); revalidatePath('/invoices'); revalidatePath('/dashboard')
}

// M-Pesa prompt (STK push) to the customer's phone. Two kinds:
//   invoice_id  -> the invoice balance; account number = invoice number
//   customer_id -> any amount up to what they owe; account number = customer number, and
//                  match_payment spreads it over their open invoices, oldest first (extra = credit)
export async function sendStkPrompt(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  if (!mpesaConfigured()) return { error: 'M-Pesa is not set up yet (Daraja keys missing in the environment).' }

  // Phone to prompt; left empty = the customer's phone on file (looked up below).
  let phone = normalizePhone(String(f.get('phone') ?? ''))
  if (phone && !isKenyanMobile(phone)) return { error: 'Enter the Safaricom number to prompt, e.g. 07XX XXX XXX.' }
  const supabase = await createClient()
  const invoiceId = String(f.get('invoice_id') ?? '') || null
  let customerId = String(f.get('customer_id') ?? '') || null
  let accountRef: string
  let amount: number

  if (invoiceId) {
    const { data: inv } = await supabase.from('v_invoice_balance').select('invoice_no, balance, status, customer_id').eq('id', invoiceId).single()
    if (!inv || inv.status === 'void') return { error: 'Invoice not found or void.' }
    const owed = Math.ceil(Number(inv.balance))
    if (owed < 1) return { error: 'Nothing is owed on this invoice.' }
    // An amount may be given for a part payment (the payment popup); otherwise the whole balance.
    const asked = String(f.get('amount') ?? '').replace(/,/g, '').trim()
    amount = asked ? Math.ceil(Number(asked)) : owed
    if (!(amount >= 1)) return { error: 'Enter the amount to request (whole shillings).' }
    if (amount > owed) return { error: `That is more than the KES ${owed.toLocaleString()} still owed on this order.` }
    if (amount > 250000) return { error: 'M-Pesa allows at most KES 250,000 per transaction.' }
    accountRef = inv.invoice_no
    customerId = inv.customer_id
  } else if (customerId) {
    const { data: c } = await supabase.from('customers').select('customer_no, active').eq('id', customerId).single()
    if (!c) return { error: 'Customer not found.' }
    amount = Math.ceil(Number(String(f.get('amount') ?? '').replace(/,/g, '')))
    if (!(amount >= 1)) return { error: 'Enter the amount to request (whole shillings).' }
    if (amount > 250000) return { error: 'M-Pesa allows at most KES 250,000 per transaction.' }
    accountRef = c.customer_no
  } else {
    return { error: 'Nothing to prompt for.' }
  }

  if (!phone) {
    const { data: c } = await supabase.from('customers').select('phone').eq('id', customerId!).single()
    phone = normalizePhone(c?.phone ?? '')
    if (!isKenyanMobile(phone)) return { error: 'The customer has no valid phone on file: enter the number to prompt.' }
  }

  // Receipt email typed in the payment popup: saved to the customer, so the receipt (and later ones) go there.
  const email = String(f.get('email') ?? '').trim().toLowerCase()
  if (email) {
    if (!/^\S+@\S+\.\S+$/.test(email)) return { error: 'Enter a valid email for the receipt, or leave it empty.' }
    const { error } = await supabase.from('customers').update({ email }).eq('id', customerId!)
    if (error) return { error: `Could not save the receipt email: ${error.message}` }
  }

  try {
    const r = await stkPush(phone, amount, accountRef)
    const { data: row, error } = await supabase.from('stk_requests').insert({
      invoice_id: invoiceId, customer_id: customerId, account_ref: accountRef, phone, amount,
      merchant_request_id: r.MerchantRequestID, checkout_request_id: r.CheckoutRequestID,
    }).select('id').single()
    if (error) return { error: `The prompt was sent, but saving it failed: ${error.message}` }
    refresh(invoiceId, customerId)
    return { ok: `Prompt sent to ${phone.replace(/^254/, '0')} for KES ${amount.toLocaleString()}. This page updates when they enter their PIN.`, id: row.id }
  } catch (e) {
    return { error: `M-Pesa did not accept the prompt: ${e instanceof Error ? e.message : String(e)}` }
  }
}

// Ask Safaricom what happened to a prompt (when the callback has not arrived, e.g. testing on
// localhost without a tunnel). A success here records the payment the same way the callback does.
export async function checkStkStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  return queryStk(String(f.get('stk_id') ?? ''))
}

async function queryStk(id: string): Promise<ActionState> {
  const db = createAdminClient()
  const { data: req } = await db.from('stk_requests').select('checkout_request_id, status, invoice_id, customer_id, created_at').eq('id', id).single()
  if (!req?.checkout_request_id) return { error: 'Prompt not found.' }
  if (req.status !== 'sent') { refresh(req.invoice_id, req.customer_id); return { ok: `Already ${req.status}.` } }

  let r: { ResultCode: string; ResultDesc: string }
  try {
    r = await stkStatus(req.checkout_request_id)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    // Daraja answers with an error while the customer is still looking at the prompt.
    if (/process/i.test(msg)) return { ok: 'Still waiting for the customer to enter their PIN. Try again in a moment.' }
    return { error: `M-Pesa status check failed: ${msg}` }
  }
  const inserted = await recordStkOutcome(db, req.checkout_request_id, {
    resultCode: Number(r.ResultCode), resultDesc: r.ResultDesc, raw: { query: r },
  })
  if (inserted) {
    const { data: status } = await db.rpc('match_payment', { p_payment: inserted })
    if (status && status !== 'unmatched') await sendReceipt(db, inserted)
  }
  refresh(req.invoice_id, req.customer_id)
  return Number(r.ResultCode) === 0
    ? { ok: 'Paid. The payment is recorded and matched.' }
    : { error: `Not paid: ${r.ResultDesc}` }
}

export type StkProgress = {
  status: string; resultDesc: string | null; receipt: string | null; amount: number
  phone: string; email: string | null; paymentId: string | null
}

// For the payment popup while it waits for the customer's PIN. Reads the prompt (the callback updates it);
// with ask=true it also asks Safaricom, for when the callback cannot reach this server (e.g. localhost).
export async function stkProgress(id: string, ask = false): Promise<StkProgress | { error: string }> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const supabase = await createClient()
  const read = () => supabase.from('stk_requests')
    .select('status, result_desc, mpesa_receipt, amount, phone, payment_id, customers(email)').eq('id', id).single()
  let { data: r } = await read()
  if (!r) return { error: 'Prompt not found.' }
  if (r.status === 'sent' && ask) {
    await queryStk(id)
    r = (await read()).data ?? r
  }
  let receipt = r.mpesa_receipt as string | null
  if (!receipt && r.payment_id) {
    const { data: pay } = await supabase.from('payments').select('mpesa_trans_id').eq('id', r.payment_id).single()
    receipt = pay?.mpesa_trans_id ?? null
  }
  return {
    status: r.status, resultDesc: r.result_desc, receipt, amount: Number(r.amount), phone: r.phone,
    email: (r.customers as unknown as { email: string | null } | null)?.email ?? null, paymentId: r.payment_id,
  }
}

export type OrderForPayment = {
  invoiceId: string; invoiceNo: string; soNo: string | null; customer: string; phone: string; email: string | null
  lines: { description: string; qty: number; unitPrice: number; total: number }[]
  total: number; paid: number; balance: number
}

// What the payment popup shows for the chosen order: its lines (products and custom mixes) and what is still owed.
export async function orderForPayment(invoiceId: string): Promise<OrderForPayment | { error: string }> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const supabase = await createClient()
  const [{ data: inv }, { data: lines }] = await Promise.all([
    supabase.from('v_invoice_balance').select('id, invoice_no, customer_id, customer_name, phone, total, balance').eq('id', invoiceId).single(),
    supabase.from('invoice_lines').select('description, qty, unit_price, line_total').eq('invoice_id', invoiceId).order('created_at'),
  ])
  if (!inv) return { error: 'Order not found.' }
  const [{ data: so }, { data: c }] = await Promise.all([
    supabase.from('invoices').select('sales_orders(so_no)').eq('id', invoiceId).single(),
    supabase.from('customers').select('email').eq('id', inv.customer_id).single(),
  ])
  const total = Number(inv.total), balance = Number(inv.balance)
  return {
    invoiceId: inv.id, invoiceNo: inv.invoice_no, soNo: (so?.sales_orders as unknown as { so_no: string } | null)?.so_no ?? null,
    customer: inv.customer_name, phone: inv.phone, email: c?.email ?? null,
    lines: (lines ?? []).map((l) => ({ description: l.description, qty: Number(l.qty), unitPrice: Number(l.unit_price), total: Number(l.line_total) })),
    total, paid: Math.round((total - balance) * 100) / 100, balance,
  }
}
