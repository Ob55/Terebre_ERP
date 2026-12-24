import type { SupabaseClient } from '@supabase/supabase-js'

export type StkOutcome = {
  resultCode: number
  resultDesc: string
  receipt?: string | null      // MpesaReceiptNumber: only the callback has it
  amount?: number | null
  phone?: string | null
  receivedAt?: string
  raw: unknown
}

// Records the result of an M-Pesa prompt, from Safaricom's callback or from "Check status".
// On success the database stores one payment (bill_ref = invoice or customer number), however many times and in
// whatever order Safaricom reports it: see record_mpesa_payment.
// Returns the new payment id (to match and send a receipt), or null when nothing new was stored.
// Use the admin (service-role) client.
export async function recordStkOutcome(db: SupabaseClient, checkoutId: string, o: StkOutcome): Promise<string | null> {
  const ok = o.resultCode === 0
  const { data: req } = await db.from('stk_requests')
    .update({
      status: ok ? 'success' : o.resultCode === 1032 ? 'cancelled' : 'failed',
      result_code: o.resultCode, result_desc: o.resultDesc,
      ...(o.receipt && { mpesa_receipt: o.receipt }), raw: o.raw,
    })
    .eq('checkout_request_id', checkoutId)
    .select('id, amount, phone, account_ref, invoices(invoice_no)')
    .maybeSingle()
  if (!ok || !req) return null

  const invoiceNo = (req.invoices as unknown as { invoice_no: string } | null)?.invoice_no
  const { data: id, error } = await db.rpc('record_mpesa_payment', {
    p_stk: req.id, p_code: o.receipt ?? null, p_amount: Number(o.amount ?? req.amount),
    p_bill_ref: req.account_ref ?? invoiceNo ?? null, p_msisdn: o.phone ?? req.phone, p_payer_name: null,
    p_received_at: o.receivedAt ?? new Date().toISOString(), p_raw: o.raw,
  })
  if (error) console.error(`[mpesa] prompt ${checkoutId} paid but not stored: ${error.message}`)
  return (id as string | null) ?? null
}
