import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { loadInvoice } from '@/lib/data/invoice'
import { renderInvoicePdf } from '@/lib/pdf/invoice'
import { pdfResponse } from '@/lib/pdf/response'

export async function GET(req: Request, ctx: RouteContext<'/api/invoices/[id]/pdf'>) {
  const { id } = await ctx.params
  const profile = await getProfile()
  if (!profile || profile.role === 'supplier') return new Response('Not found', { status: 404 })
  const doc = await loadInvoice(await createClient(), id)
  if (!doc) return new Response('Not found', { status: 404 })
  const download = new URL(req.url).searchParams.has('download')
  return pdfResponse(await renderInvoicePdf(doc), `${doc.invoice.invoice_no}.pdf`, download)
}
