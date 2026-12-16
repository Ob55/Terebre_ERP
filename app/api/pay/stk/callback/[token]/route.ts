import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkCallback } from '@/lib/mpesa/guard'
import { parseMpesaTime } from '@/lib/mpesa/daraja'
import { sendReceipt } from '@/lib/payments'

type Item = { Name: string; Value?: string | number }
type Stk = {
  Body: { stkCallback: {
    MerchantRequestID: string; CheckoutRequestID: string; ResultCode: number; ResultDesc: string
    CallbackMetadata?: { Item: Item[] }
  } }
}

// Result of an M-Pesa prompt. A successful prompt is recorded as a payment keyed on the receipt
// number, so if the C2B confirmation for the same money also arrives it is ignored (no double post).
export async function POST(req: Request, ctx: RouteContext<'/api/pay/stk/callback/[token]'>) {
  const { token } = await ctx.params
  if (!checkCallback(req, token).ok) return new Response('Forbidden', { status: 403 })
  let body: Stk
  try { body = await req.json() } catch { return Response.json({ ResultCode: 1, ResultDesc: 'Bad payload' }, { status: 400 }) }
  const cb = body?.Body?.stkCallback
  if (!cb?.CheckoutRequestID) return Response.json({ ResultCode: 0, ResultDesc: 'Ignored' })

  const meta = Object.fromEntries((cb.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]))
  const ok = Number(cb.ResultCode) === 0
  const db = createAdminClient()
  const { data: reqRow } = await db.from('stk_requests')
    .update({
      status: ok ? 'success' : Number(cb.ResultCode) === 1032 ? 'cancelled' : 'failed',
      result_code: Number(cb.ResultCode), result_desc: cb.ResultDesc,
      mpesa_receipt: (meta.MpesaReceiptNumber as string) ?? null, raw: body,
    })
    .eq('checkout_request_id', cb.CheckoutRequestID)
    .select('invoice_id, invoices(invoice_no, customer_id)')
    .maybeSingle()

  if (ok && meta.MpesaReceiptNumber && reqRow) {
    const inv = reqRow.invoices as unknown as { invoice_no: string; customer_id: string }
    const { data } = await db.from('payments').upsert({
      source: 'mpesa', method: 'mpesa',
      mpesa_trans_id: String(meta.MpesaReceiptNumber),
      amount: Number(meta.Amount),
      msisdn: meta.PhoneNumber ? String(meta.PhoneNumber) : null,
      bill_ref: inv.invoice_no,
      received_at: parseMpesaTime(meta.TransactionDate),
      raw: body,
    }, { onConflict: 'mpesa_trans_id', ignoreDuplicates: true }).select('id')
    const inserted = data?.[0]?.id
    if (inserted) {
      after(async () => {
        const { data: status } = await db.rpc('match_payment', { p_payment: inserted })
        if (status && status !== 'unmatched') await sendReceipt(db, inserted)
      })
    }
  }
  return Response.json({ ResultCode: 0, ResultDesc: 'Accepted' })
}
