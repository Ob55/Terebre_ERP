import type { SupabaseClient } from '@supabase/supabase-js'
import { stkStatus } from '@/lib/mpesa/daraja'
import { recordStkOutcome } from '@/lib/mpesa/stk'
import { sendReceipt } from '@/lib/payments'

// After a prompt's payment is stored: match it to its invoice, send the receipt and, for an online
// order, tell staff there is something to pack. Use the admin (service-role) client.
export async function finishStkPayment(db: SupabaseClient, paymentId: string) {
  const { data: status } = await db.rpc('match_payment', { p_payment: paymentId })
  if (!status || status === 'unmatched') return
  await sendReceipt(db, paymentId)
  const { data: req } = await db.from('stk_requests')
    .select('amount, invoices(sales_orders(id, so_no, source))').eq('payment_id', paymentId).maybeSingle()
  const so = (req?.invoices as unknown as { sales_orders: { id: string; so_no: string; source: string } | null } | null)?.sales_orders
  if (so?.source !== 'web') return
  const { error } = await db.rpc('notify_staff', {
    p_title: `Online order ${so.so_no} is paid`,
    p_body: `KES ${Number(req!.amount).toLocaleString()} by M-Pesa. Open it for the pick-up or delivery details.`,
    p_link: `/sales-orders/${so.id}`,
  })
  if (error) console.error('[shop] staff alert failed', error.message)
}

export type Settled = { state: 'waiting' | 'settled' | 'unknown'; resultCode?: number; resultDesc?: string }

// Ask Safaricom what happened to a prompt that is still "sent" and record the answer the same way the
// callback does. "waiting" = the customer still has it on screen; "unknown" = Safaricom did not answer.
export async function settleStk(db: SupabaseClient, checkoutRequestId: string): Promise<Settled> {
  let r: { ResultCode: string; ResultDesc: string }
  try {
    r = await stkStatus(checkoutRequestId)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return /process/i.test(msg) ? { state: 'waiting' } : { state: 'unknown', resultDesc: msg }
  }
  const resultCode = Number(r.ResultCode)
  if (resultCode === 4999) return { state: 'waiting' }   // Daraja's other way of saying "still processing"
  const inserted = await recordStkOutcome(db, checkoutRequestId, { resultCode, resultDesc: r.ResultDesc, raw: { query: r } })
  if (inserted) await finishStkPayment(db, inserted)
  return { state: 'settled', resultCode, resultDesc: r.ResultDesc }
}
