import type { SupabaseClient } from '@supabase/supabase-js'
import { callbackUrl, isSandbox, stkStatus } from '@/lib/mpesa/daraja'
import { recordStkOutcome } from '@/lib/mpesa/stk'
import { sendReceipt } from '@/lib/payments'
import { loadReceipt } from '@/lib/data/receipt'
import { renderReceiptPdf } from '@/lib/pdf/receipt'
import type { Attachment } from '@/lib/notify/email'
import { typedEmail } from '@/lib/shop/notes'

// After a prompt's payment is stored: match it to its invoice, send the receipt and, for an online
// order, tell staff there is something to pack. Use the admin (service-role) client.
export async function finishStkPayment(db: SupabaseClient, paymentId: string) {
  const { data: status } = await db.rpc('match_payment', { p_payment: paymentId })
  if (!status || status === 'unmatched') return
  const { data: req } = await db.from('stk_requests')
    .select('amount, invoices(sales_orders(id, so_no, source, notes))').eq('payment_id', paymentId).maybeSingle()
  const so = (req?.invoices as unknown as { sales_orders: { id: string; so_no: string; source: string; notes: string | null } | null } | null)?.sales_orders
  if (so?.source !== 'web') { await sendReceipt(db, paymentId); return }

  await sendOnlineReceipt(db, paymentId, typedEmail(so.notes))
  const { error } = await db.rpc('notify_staff', {
    p_title: `Online order ${so.so_no} is paid`,
    p_body: `KES ${Number(req!.amount).toLocaleString()} by M-Pesa. Open it for the pick-up or delivery details.`,
    p_link: `/sales-orders/${so.id}`,
  })
  if (error) console.error('[shop] staff alert failed', error.message)
}

// Issue the ERP's own receipt for an online order and email it as a PDF to the address typed at checkout.
async function sendOnlineReceipt(db: SupabaseClient, paymentId: string, email: string | null) {
  const { data: issued, error } = await db.rpc('create_receipt', { p_payment: paymentId })
  if (error) console.error('[shop] receipt not issued', error.message)
  const attachments: Attachment[] = []
  try {
    const doc = issued?.receipt_id ? await loadReceipt(db, issued.receipt_id) : null
    if (doc) {
      if (email) doc.customer = { ...doc.customer, email }
      attachments.push({ filename: `${doc.receipt.receipt_no}.pdf`, content: await renderReceiptPdf(doc) })
    }
  } catch (e) {
    console.error('[shop] receipt PDF failed', e instanceof Error ? e.message : e)   // the email itself still goes out
  }
  const sent = await sendReceipt(db, paymentId, { email, attachments })
  if (issued?.receipt_id && sent?.email?.status === 'sent') {
    await db.from('receipts').update({ sent_at: new Date().toISOString() }).eq('id', issued.receipt_id)
  }
}

const callbackHost = () => { try { return new URL(callbackUrl('stk/callback')).host } catch { return 'NO VALID ADDRESS' } }

export type Settled = { state: 'waiting' | 'settled' | 'unknown'; resultCode?: number; resultDesc?: string }

// Ask Safaricom what happened to a prompt that is still "sent" and record the answer the same way the
// callback does. "waiting" = the customer still has it on screen; "unknown" = Safaricom did not answer.
export async function settleStk(db: SupabaseClient, checkoutRequestId: string): Promise<Settled> {
  let r: { ResultCode: string; ResultDesc: string }
  try {
    r = await stkStatus(checkoutRequestId)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/process/i.test(msg)) {
      console.info(`[mpesa] status check: ${msg} (${isSandbox() ? 'sandbox' : 'production'}, shortcode ${process.env.MPESA_STK_SHORTCODE}, callbacks to ${callbackHost()})`)
      return { state: 'waiting' }
    }
    // Without this line a wrong key, shortcode or callback address looks like a customer who has not paid yet.
    console.error(`[mpesa] status check failed (${isSandbox() ? 'sandbox' : 'production'}, shortcode ${process.env.MPESA_STK_SHORTCODE}, callbacks to ${callbackHost()}): ${msg}`)
    return { state: 'unknown', resultDesc: msg }
  }
  const resultCode = Number(r.ResultCode)
  console.info(`[mpesa] status check answered ${r.ResultCode}: ${r.ResultDesc}`)
  if (resultCode === 4999) return { state: 'waiting' }   // Daraja's other way of saying "still processing"
  const inserted = await recordStkOutcome(db, checkoutRequestId, { resultCode, resultDesc: r.ResultDesc, raw: { query: r } })
  if (inserted) await finishStkPayment(db, inserted)
  return { state: 'settled', resultCode, resultDesc: r.ResultDesc }
}
