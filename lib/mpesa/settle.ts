import type { SupabaseClient } from '@supabase/supabase-js'
import { callbackUrl, isSandbox, stkStatus } from '@/lib/mpesa/daraja'
import { recordStkOutcome } from '@/lib/mpesa/stk'
import { sendReceipt } from '@/lib/payments'
import { loadReceipt } from '@/lib/data/receipt'
import { renderReceiptPdf } from '@/lib/pdf/receipt'
import type { Attachment } from '@/lib/notify/email'
import { typedEmail } from '@/lib/shop/notes'

// After a prompt's payment is stored: match it to its invoice, then send the receipt.
// Use the admin (service-role) client.
export async function finishStkPayment(db: SupabaseClient, paymentId: string) {
  const { data: status } = await db.rpc('match_payment', { p_payment: paymentId })
  if (!status || status === 'unmatched') return
  await finishPayment(db, paymentId)
}

// Send the receipt for a matched payment and, for an online order, tell staff there is something to pack.
export async function finishPayment(db: SupabaseClient, paymentId: string) {
  const { data: pay } = await db.from('payments')
    .select('amount, invoices(sales_orders(id, so_no, source, notes))').eq('id', paymentId).maybeSingle()
  const so = (pay?.invoices as unknown as { sales_orders: { id: string; so_no: string; source: string; notes: string | null } | null } | null)?.sales_orders
  if (so?.source !== 'web') { await sendReceipt(db, paymentId); return }

  const { data: visit } = await db.from('appointments').select('id, appointment_no, practitioner, scheduled_at').eq('so_id', so.id).maybeSingle()
  if (visit) {
    await sendOnlineReceipt(db, paymentId, null)
    const when = new Date(visit.scheduled_at).toLocaleString('en-GB', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' })
    const { error } = await db.rpc('notify_staff', {
      p_title: `Appointment ${visit.appointment_no} is paid`,
      p_body: `${visit.practitioner}, ${when}. Call the patient to confirm the time.`, p_link: `/appointments/${visit.id}`,
    })
    if (error) console.error('[portal book] staff alert failed', error.message)
    return
  }

  await sendOnlineReceipt(db, paymentId, typedEmail(so.notes))
  const { error } = await db.rpc('notify_staff', {
    p_title: `Online order ${so.so_no} is paid`,
    p_body: `KES ${Number(pay!.amount).toLocaleString()} by M-Pesa. Open it for the pick-up or delivery details.`,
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

// For the logs: which M-Pesa this is and where it sends its confirmations. No secrets.
const setup = () => {
  let host = 'NO VALID ADDRESS'
  try { host = new URL(callbackUrl('stk/callback')).host } catch { /* keep the warning */ }
  return `${isSandbox() ? 'sandbox' : 'production'}, shortcode ${process.env.MPESA_STK_SHORTCODE}, callbacks to ${host}`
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
    if (/process/i.test(msg)) return { state: 'waiting' }
    // Without this line a wrong key, shortcode or callback address looks like a customer who has not paid yet.
    console.error(`[mpesa] status check failed (${setup()}): ${msg}`)
    return { state: 'unknown', resultDesc: msg }
  }
  const resultCode = Number(r.ResultCode)
  console.info(`[mpesa] status check answered ${r.ResultCode}: ${r.ResultDesc} (${setup()})`)
  if (resultCode === 4999) return { state: 'waiting' }   // Daraja's other way of saying "still processing"
  const inserted = await recordStkOutcome(db, checkoutRequestId, { resultCode, resultDesc: r.ResultDesc, raw: { query: r } })
  if (inserted) await finishStkPayment(db, inserted)
  return { state: 'settled', resultCode, resultDesc: r.ResultDesc }
}
