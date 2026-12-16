import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { loadPo } from '@/lib/data/po'
import { renderPoPdf } from '@/lib/pdf/po'
import { pdfResponse } from '@/lib/pdf/response'

// Staff and the PO's own supplier (RLS decides what loads).
export async function GET(req: Request, ctx: RouteContext<'/api/purchase-orders/[id]/pdf'>) {
  const { id } = await ctx.params
  if (!(await getProfile())) return new Response('Not found', { status: 404 })
  const doc = await loadPo(await createClient(), id)
  if (!doc) return new Response('Not found', { status: 404 })
  return pdfResponse(await renderPoPdf(doc), `${doc.po.po_no}.pdf`, new URL(req.url).searchParams.has('download'))
}
