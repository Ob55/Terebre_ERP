import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { loadDeliveryNote } from '@/lib/data/delivery-note'
import { renderDeliveryNotePdf } from '@/lib/pdf/delivery-note'
import { pdfResponse } from '@/lib/pdf/response'

export async function GET(req: Request, ctx: RouteContext<'/api/delivery-notes/[id]/pdf'>) {
  const { id } = await ctx.params
  const profile = await getProfile()
  if (!profile || profile.role === 'supplier') return new Response('Not found', { status: 404 })
  const doc = await loadDeliveryNote(await createClient(), id)
  if (!doc) return new Response('Not found', { status: 404 })
  const download = new URL(req.url).searchParams.has('download')
  return pdfResponse(await renderDeliveryNotePdf(doc), `${doc.dn.dn_no}.pdf`, download)
}
