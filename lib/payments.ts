import type { SupabaseClient } from '@supabase/supabase-js'
import { notify } from '@/lib/notify'
import { paymentReceipt } from '@/lib/notify/templates'

// After a payment is matched (or held as credit): receipt by SMS to the customer's phone on file,
// and by email when the customer has one.
// M-Pesa masks the payer's MSISDN in C2B callbacks, so the account phone is used instead.
export async function sendReceipt(db: SupabaseClient, paymentId: string) {
  const { data: pay } = await db.from('payments')
    .select('id, amount, mpesa_trans_id, reference, match_status, customer_id').eq('id', paymentId).single()
  if (!pay || pay.match_status === 'unmatched' || !pay.customer_id) return null
  const [{ data: c }, { data: allocs }, { data: credit }, { data: st }] = await Promise.all([
    db.from('customers').select('full_name, phone, email').eq('id', pay.customer_id).single(),
    db.from('payment_allocations').select('invoice_id').eq('payment_id', paymentId),
    db.from('customer_credits').select('amount').eq('payment_id', paymentId).gt('amount', 0),
    db.from('settings').select('company_name').eq('id', 1).single(),
  ])
  if (!c) return null
  const ids = (allocs ?? []).map((a) => a.invoice_id)
  const { data: invs } = ids.length
    ? await db.from('v_invoice_balance').select('invoice_no, balance').in('id', ids)
    : { data: [] as { invoice_no: string; balance: number }[] }
  const body = paymentReceipt(
    { amount: Number(pay.amount), code: pay.mpesa_trans_id ?? pay.reference, company: st?.company_name ?? 'Terebra', customer: c.full_name },
    (invs ?? []).map((i) => ({ invoice_no: i.invoice_no, balance: Number(i.balance) })),
    (credit ?? []).reduce((s, x) => s + Number(x.amount), 0),
  )
  const related = { table: 'payments', id: paymentId }
  const [sms, email] = await Promise.all([
    notify({ channel: 'sms', to: c.phone, body, template: 'payment_receipt', related }),
    c.email ? notify({ channel: 'email', to: c.email, subject: `Payment receipt from ${st?.company_name ?? 'Terebra'}`, body, template: 'payment_receipt', related }) : null,
  ])
  return { sms, email }
}
