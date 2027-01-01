import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkCallback } from '@/lib/mpesa/guard'
import { parseMpesaTime } from '@/lib/mpesa/daraja'
import { finishPayment } from '@/lib/mpesa/settle'

type C2B = {
  TransID: string; TransTime: string; TransAmount: string; BusinessShortCode: string
  BillRefNumber?: string; MSISDN?: string; FirstName?: string; MiddleName?: string; LastName?: string
}

const ACK = () => Response.json({ ResultCode: 0, ResultDesc: 'Accepted' })

// Safaricom posts every paybill payment here. Store it (once, even if a prompt already recorded it), acknowledge at once,
// then match and send the receipt after the response.
export async function POST(req: Request, ctx: RouteContext<'/api/pay/c2b/confirmation/[token]'>) {
  const { token } = await ctx.params
  const guard = checkCallback(req, token)
  if (!guard.ok) {
    console.warn(`[mpesa:c2b] rejected: ${guard.reason}`)
    return new Response('Forbidden', { status: 403 })
  }
  let body: C2B
  try { body = await req.json() } catch { return Response.json({ ResultCode: 1, ResultDesc: 'Bad payload' }, { status: 400 }) }
  if (!body?.TransID || !(Number(body.TransAmount) > 0)) return ACK()

  const db = createAdminClient()
  const payer = [body.FirstName, body.MiddleName, body.LastName].filter(Boolean).join(' ')
  const { data: inserted, error } = await db.rpc('record_mpesa_payment', {
    p_code: body.TransID, p_amount: Number(body.TransAmount), p_bill_ref: body.BillRefNumber ?? null, p_msisdn: body.MSISDN ?? null,
    p_payer_name: payer || null,
    p_received_at: parseMpesaTime(body.TransTime), p_raw: body,
  })

  if (error) {
    // Tell Safaricom to retry; the payment is safe on their side.
    console.error('[mpesa:c2b] store failed', error.message)
    return Response.json({ ResultCode: 1, ResultDesc: 'Temporary failure' }, { status: 500 })
  }
  // A prompt already stored this money, but only this message carries the payer's name.
  if (!inserted && payer) {
    const { error: nErr } = await db.rpc('set_mpesa_payer_name', { p_code: body.TransID, p_name: payer })
    if (nErr) console.error('[mpesa:c2b] payer name not saved', nErr.message)
  }
  if (inserted) {
    after(async () => {
      // A website customer may have typed this code already.
      const { data: claim } = await db.from('payment_codes').select('id').eq('code', body.TransID).eq('status', 'pending').maybeSingle()
      if (claim) {
        const { error: cErr } = await db.rpc('confirm_payment_code', { p_id: claim.id })
        if (!cErr) return finishPayment(db, inserted)
        console.warn('[mpesa:c2b] website code not confirmed:', cErr.message)
      }
      const { data: status, error: mErr } = await db.rpc('match_payment', { p_payment: inserted })
      if (mErr) return console.error('[mpesa:c2b] match failed', mErr.message)
      if (status !== 'unmatched') await finishPayment(db, inserted)
    })
  }
  return ACK()
}
