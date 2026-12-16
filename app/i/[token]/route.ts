import { createAdminClient } from '@/lib/supabase/admin'
import { verifyToken } from '@/lib/links'
import { loadInvoice } from '@/lib/data/invoice'
import { loadStatement } from '@/lib/data/statement'
import { renderInvoicePdf } from '@/lib/pdf/invoice'
import { renderStatementPdf } from '@/lib/pdf/statement'
import { pdfResponse, statementRange } from '@/lib/pdf/response'

// Public, signed links sent to customers by SMS and email. No login needed.
export async function GET(_req: Request, ctx: RouteContext<'/i/[token]'>) {
  const { token } = await ctx.params
  const t = verifyToken(token)
  if (!t) return new Response('This link is not valid.', { status: 404 })
  const db = createAdminClient()

  if (t.kind === 'inv') {
    const doc = await loadInvoice(db, t.id)
    if (!doc) return new Response('Not found', { status: 404 })
    return pdfResponse(await renderInvoicePdf(doc), `${doc.invoice.invoice_no}.pdf`)
  }
  const [from, to] = (t.extra ?? '').split('_')
  const range = statementRange(from ?? null, to ?? null)
  const st = await loadStatement(db, t.id, range.from, range.to)
  if (!st) return new Response('Not found', { status: 404 })
  return pdfResponse(await renderStatementPdf(st), `Statement-${st.customer.customer_no}.pdf`)
}
