import { createAdminClient } from '@/lib/supabase/admin'
import { verifyToken } from '@/lib/links'
import { loadInvoice } from '@/lib/data/invoice'
import { loadQuotation } from '@/lib/data/quotation'
import { loadReceipt } from '@/lib/data/receipt'
import { loadDeliveryNote } from '@/lib/data/delivery-note'
import { loadStatement } from '@/lib/data/statement'
import { renderInvoicePdf } from '@/lib/pdf/invoice'
import { renderQuotationPdf } from '@/lib/pdf/quotation'
import { renderReceiptPdf } from '@/lib/pdf/receipt'
import { renderDeliveryNotePdf } from '@/lib/pdf/delivery-note'
import { renderStatementPdf } from '@/lib/pdf/statement'
import { pdfResponse, statementRange } from '@/lib/pdf/response'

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
  if (t.kind === 'qt') {
    const doc = await loadQuotation(db, t.id)
    if (!doc) return new Response('Not found', { status: 404 })
    return pdfResponse(await renderQuotationPdf(doc), `${doc.quote.quote_no}.pdf`)
  }
  if (t.kind === 'rcpt') {
    const doc = await loadReceipt(db, t.id)
    if (!doc) return new Response('Not found', { status: 404 })
    return pdfResponse(await renderReceiptPdf(doc), `${doc.receipt.receipt_no}.pdf`)
  }
  if (t.kind === 'dn') {
    const doc = await loadDeliveryNote(db, t.id)
    if (!doc) return new Response('Not found', { status: 404 })
    return pdfResponse(await renderDeliveryNotePdf(doc), `${doc.dn.dn_no}.pdf`)
  }
  const [from, to] = (t.extra ?? '').split('_')
  const range = statementRange(from ?? null, to ?? null)
  const st = await loadStatement(db, t.id, range.from, range.to)
  if (!st) return new Response('Not found', { status: 404 })
  return pdfResponse(await renderStatementPdf(st), `Statement-${st.customer.customer_no}.pdf`)
}
