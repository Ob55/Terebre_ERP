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
// On success it stores one payment (bill_ref = invoice or customer number) and links it to the prompt,
// so whichever arrives second only fills in the receipt number instead of posting the money twice.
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
    .select('id, amount, phone, payment_id, account_ref, invoices(invoice_no)')
    .maybeSingle()
  if (!ok || !req) return null

  if (req.payment_id) {
    // Already stored by the other path: just add the receipt number if it was missing.
    if (o.receipt) {
      await db.from('payments').update({ mpesa_trans_id: o.receipt }).eq('id', req.payment_id).is('mpesa_trans_id', null)
    }
    return null
  }

  const invoiceNo = (req.invoices as unknown as { invoice_no: string } | null)?.invoice_no
  const row = {
    source: 'mpesa' as const, method: 'mpesa' as const,
    mpesa_trans_id: o.receipt ?? null,
    reference: o.receipt ? null : `STK ${checkoutId}`,
    amount: Number(o.amount ?? req.amount),
    msisdn: o.phone ?? req.phone,
    bill_ref: req.account_ref ?? invoiceNo ?? null,
    received_at: o.receivedAt ?? new Date().toISOString(),
    raw: o.raw,
  }
  const { data } = o.receipt
    ? await db.from('payments').upsert(row, { onConflict: 'mpesa_trans_id', ignoreDuplicates: true }).select('id')
    : await db.from('payments').insert(row).select('id')
  const id = data?.[0]?.id as string | undefined
  if (!id) return null
  // Claim the prompt; if the other path got there first, drop ours.
  const { data: claimed } = await db.from('stk_requests').update({ payment_id: id }).eq('id', req.id).is('payment_id', null).select('id')
  if (!claimed?.length) {
    await db.from('payments').delete().eq('id', id)
    return null
  }
  return id
}
