import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkCallback } from '@/lib/mpesa/guard'
import { parseMpesaTime } from '@/lib/mpesa/daraja'
import { sendReceipt } from '@/lib/payments'
import { recordStkOutcome } from '@/lib/mpesa/stk'

type Item = { Name: string; Value?: string | number }
type Stk = {
  Body: { stkCallback: {
    MerchantRequestID: string; CheckoutRequestID: string; ResultCode: number; ResultDesc: string
    CallbackMetadata?: { Item: Item[] }
  } }
}

// Result of an M-Pesa prompt. A successful prompt is recorded as a payment keyed on the receipt
// number, so if the C2B confirmation for the same money also arrives it is ignored (no double post).
// "Check status" may have stored it already; then only the receipt number is filled in.
export async function POST(req: Request, ctx: RouteContext<'/api/pay/stk/callback/[token]'>) {
  const { token } = await ctx.params
  if (!checkCallback(req, token).ok) return new Response('Forbidden', { status: 403 })
  let body: Stk
  try { body = await req.json() } catch { return Response.json({ ResultCode: 1, ResultDesc: 'Bad payload' }, { status: 400 }) }
  const cb = body?.Body?.stkCallback
  if (!cb?.CheckoutRequestID) return Response.json({ ResultCode: 0, ResultDesc: 'Ignored' })

  const meta = Object.fromEntries((cb.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]))
  const db = createAdminClient()
  const inserted = await recordStkOutcome(db, cb.CheckoutRequestID, {
    resultCode: Number(cb.ResultCode), resultDesc: cb.ResultDesc,
    receipt: meta.MpesaReceiptNumber ? String(meta.MpesaReceiptNumber) : null,
    amount: meta.Amount !== undefined ? Number(meta.Amount) : null,
    phone: meta.PhoneNumber ? String(meta.PhoneNumber) : null,
    receivedAt: parseMpesaTime(meta.TransactionDate),
    raw: body,
  })
  if (inserted) {
    after(async () => {
      const { data: status } = await db.rpc('match_payment', { p_payment: inserted })
      if (status && status !== 'unmatched') await sendReceipt(db, inserted)
    })
  }
  return Response.json({ ResultCode: 0, ResultDesc: 'Accepted' })
}
