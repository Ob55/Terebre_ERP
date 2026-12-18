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

  const phone = normalizePhone(String(f.get('phone') ?? ''))
  if (!isKenyanMobile(phone)) return { error: 'Enter the Safaricom number to prompt, e.g. 0712 345 678.' }
  const supabase = await createClient()
  const invoiceId = String(f.get('invoice_id') ?? '') || null
  let customerId = String(f.get('customer_id') ?? '') || null
  let accountRef: string
  let amount: number

  if (invoiceId) {
    const { data: inv } = await supabase.from('v_invoice_balance').select('invoice_no, balance, status, customer_id').eq('id', invoiceId).single()
    if (!inv || inv.status === 'void') return { error: 'Invoice not found or void.' }
    amount = Math.ceil(Number(inv.balance))
    if (amount < 1) return { error: 'Nothing is owed on this invoice.' }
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

  try {
    const r = await stkPush(phone, amount, accountRef)
    const { error } = await supabase.from('stk_requests').insert({
      invoice_id: invoiceId, customer_id: customerId, account_ref: accountRef, phone, amount,
      merchant_request_id: r.MerchantRequestID, checkout_request_id: r.CheckoutRequestID,
    })
    if (error) return { error: `The prompt was sent, but saving it failed: ${error.message}` }
    refresh(invoiceId, customerId)
    return { ok: `Prompt sent to ${phone.replace(/^254/, '0')} for KES ${amount.toLocaleString()}. This page updates when they enter their PIN.` }
  } catch (e) {
    return { error: `M-Pesa did not accept the prompt: ${e instanceof Error ? e.message : String(e)}` }
  }
}

// Ask Safaricom what happened to a prompt (when the callback has not arrived, e.g. testing on
// localhost without a tunnel). A success here records the payment the same way the callback does.
export async function checkStkStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('stk_id') ?? '')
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
