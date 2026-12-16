import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { loadStatement } from '@/lib/data/statement'
import { renderStatementPdf } from '@/lib/pdf/statement'
import { pdfResponse, statementRange } from '@/lib/pdf/response'

export async function GET(req: Request, ctx: RouteContext<'/api/customers/[id]/statement'>) {
  const { id } = await ctx.params
  const profile = await getProfile()
  if (!profile || profile.role === 'supplier') return new Response('Not found', { status: 404 })
  const sp = new URL(req.url).searchParams
  const { from, to } = statementRange(sp.get('from'), sp.get('to'))
  const st = await loadStatement(await createClient(), id, from, to)
  if (!st) return new Response('Not found', { status: 404 })
  return pdfResponse(await renderStatementPdf(st), `Statement-${st.customer.customer_no}-${to}.pdf`)
}
