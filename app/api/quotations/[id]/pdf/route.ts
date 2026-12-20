import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { loadQuotation } from '@/lib/data/quotation'
import { renderQuotationPdf } from '@/lib/pdf/quotation'
import { pdfResponse } from '@/lib/pdf/response'

export async function GET(req: Request, ctx: RouteContext<'/api/quotations/[id]/pdf'>) {
  const { id } = await ctx.params
  const profile = await getProfile()
  if (!profile || profile.role === 'supplier') return new Response('Not found', { status: 404 })
  const doc = await loadQuotation(await createClient(), id)
  if (!doc) return new Response('Not found', { status: 404 })
  const download = new URL(req.url).searchParams.has('download')
  return pdfResponse(await renderQuotationPdf(doc), `${doc.quote.quote_no}.pdf`, download)
}
