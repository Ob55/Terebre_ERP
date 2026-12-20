import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { loadReceipt } from '@/lib/data/receipt'
import { renderReceiptPdf } from '@/lib/pdf/receipt'
import { pdfResponse } from '@/lib/pdf/response'

export async function GET(req: Request, ctx: RouteContext<'/api/receipts/[id]/pdf'>) {
  const { id } = await ctx.params
  const profile = await getProfile()
  if (!profile || profile.role === 'supplier') return new Response('Not found', { status: 404 })
  const doc = await loadReceipt(await createClient(), id)
  if (!doc) return new Response('Not found', { status: 404 })
  const download = new URL(req.url).searchParams.has('download')
  return pdfResponse(await renderReceiptPdf(doc), `${doc.receipt.receipt_no}.pdf`, download)
}
