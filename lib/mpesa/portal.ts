import type { SupabaseClient } from '@supabase/supabase-js'
import { stkPush } from '@/lib/mpesa/daraja'
import { settleStk } from '@/lib/mpesa/settle'

// A patient pays one of their own invoices with an M-Pesa prompt. Use the admin client, and always pass the
// customer id of whoever is signed in: every query here is limited to it.
export type PayState = {
  state: 'paid' | 'cancelled' | 'waiting' | 'failed' | 'unpaid'
  reason: 'insufficient_funds' | 'timeout' | 'wrong_pin' | 'you_cancelled' | null
  owed: number; receipt: string | null
}
const REASON: Record<number, PayState['reason']> = { 1: 'insufficient_funds', 1032: 'you_cancelled', 1037: 'timeout', 2001: 'wrong_pin' }
type Prompt = { id: string; status: string; result_code: number | null; mpesa_receipt: string | null; checkout_request_id: string | null; created_at: string }

async function read(db: SupabaseClient, customerId: string, invoiceId: string): Promise<{ view: PayState; last: Prompt | undefined } | null> {
  const { data: inv, error } = await db.from('invoices')
    .select('status, total, amount_paid, credited, stk_requests(id, status, result_code, mpesa_receipt, checkout_request_id, created_at)')
    .eq('id', invoiceId).eq('customer_id', customerId).maybeSingle()
  if (error) throw new Error(error.message)
  if (!inv) return null
  const prompts = [...(inv.stk_requests as unknown as Prompt[])].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const last = prompts[0], age = last ? Date.now() - Date.parse(last.created_at) : Infinity
  const owed = Math.max(0, Math.round((Number(inv.total) - Number(inv.amount_paid) - Number(inv.credited)) * 100) / 100)
  const receipt = prompts.find((p) => p.status === 'success')?.mpesa_receipt ?? null
  const view = (state: PayState['state'], reason: PayState['reason'] = null) => ({ view: { state, reason, owed, receipt }, last })
  if (inv.status === 'void') return view('cancelled')
  if (owed <= 0 || inv.status === 'paid') return view('paid')
  // 'success' with money still owed is the second between the payment arriving and being matched.
  if (last && age < 180_000 && ['sent', 'success'].includes(last.status)) return view('waiting')
  if (last && age < 600_000 && ['failed', 'cancelled'].includes(last.status)) return view('failed', REASON[last.result_code ?? -1] ?? null)
  return view('unpaid')
}

/** Where the payment stands. After 8 seconds without an answer it asks Safaricom too, at most every 5 seconds. */
export async function payState(db: SupabaseClient, customerId: string, invoiceId: string): Promise<PayState | null> {
  const now = await read(db, customerId, invoiceId)
  if (!now) return null
  const { last } = now
  if (last?.status !== 'sent' || !last.checkout_request_id || now.view.state === 'paid' || Date.now() - Date.parse(last.created_at) < 8_000) return now.view
  const { data: mine } = await db.from('stk_requests').update({ checked_at: new Date().toISOString() }).eq('id', last.id).eq('status', 'sent')
    .or(`checked_at.is.null,checked_at.lt.${new Date(Date.now() - 5_000).toISOString()}`).select('id')
  if (!mine?.length) return now.view
  await settleStk(db, last.checkout_request_id)
  return (await read(db, customerId, invoiceId))?.view ?? now.view
}

/** Send the prompt for everything still owed. Returns an error code, or null when it is on its way. */
export async function sendPortalPrompt(db: SupabaseClient, customerId: string, invoiceId: string, phone: string): Promise<string | null> {
  const before = await payState(db, customerId, invoiceId)      // an earlier prompt may just have been paid
  if (!before) return 'not_found'
  if (before.state === 'paid' || before.state === 'cancelled') return before.state
  const { data, error } = await db.rpc('claim_portal_prompt', { p_customer: customerId, p_invoice: invoiceId, p_phone: phone })
  if (error) {
    const code = /PAY:([a-z_]+)/.exec(error.message)?.[1]
    if (!code) console.error('[portal pay] prompt not reserved:', error.message)
    return code ?? 'server'
  }
  const claim = data as { id: string; amount: number; ref: string }
  let sent
  try {
    sent = await stkPush(phone, Number(claim.amount), claim.ref)
  } catch (e) {
    console.error(`[portal pay] prompt for ${claim.ref} refused:`, e instanceof Error ? e.message : e)
    await db.from('stk_requests').update({ status: 'failed', result_desc: 'M-Pesa did not accept the prompt' }).eq('id', claim.id)
    return 'prompt_failed'
  }
  const { error: saveErr } = await db.from('stk_requests')
    .update({ merchant_request_id: sent.MerchantRequestID, checkout_request_id: sent.CheckoutRequestID }).eq('id', claim.id)
  // The Paybill confirmation still records the money, matched by its invoice number.
  if (saveErr) console.error(`[portal pay] prompt for ${claim.ref} sent but its id was not saved: ${saveErr.message}`)
  return null
}
