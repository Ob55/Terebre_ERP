import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { pdfResponse, statementRange } from '@/lib/pdf/response'
import { renderToBuffer } from '@react-pdf/renderer'
import { SupplierStatementDoc } from './pdf'

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const profile = await getProfile()
  if (!profile || profile.role === 'supplier') return new Response('Not found', { status: 404 })
  const sp = new URL(req.url).searchParams
  const { from, to } = statementRange(sp.get('from'), sp.get('to'))

  const supabase = await createClient()
  const [{ data: supplier }, { data: invoices }, { data: payments }, { data: settings }] = await Promise.all([
    supabase.from('suppliers').select('*').eq('id', id).single(),
    supabase.from('supplier_invoices').select('*')
      .eq('supplier_id', id).gte('txn_date', from).lte('txn_date', to)
      .order('txn_date'),
    supabase.from('supplier_payments').select('*')
      .eq('supplier_id', id).gte('payment_date', from).lte('payment_date', to)
      .order('payment_date'),
    supabase.from('settings').select('company_name, postal_address, physical_address, phone, email, logo_url, kra_pin').single(),
  ])
  if (!supplier) return new Response('Not found', { status: 404 })

  const buf = await renderToBuffer(
    SupplierStatementDoc({ supplier, invoices: invoices ?? [], payments: payments ?? [], from, to, st: settings })
  )
  return pdfResponse(Buffer.from(buf), `Supplier-Statement-${supplier.company_name}-${to}.pdf`)
}
