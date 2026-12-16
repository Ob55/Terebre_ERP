import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadPo } from '@/lib/data/po'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { SupplierInvoiceForm } from '@/components/buy/supplier-invoice-form'
import { enterSupplierInvoice } from '../actions'

// Admin enters a paper invoice on the supplier's behalf.
export default async function NewSupplierInvoicePage(props: PageProps<'/supplier-invoices/new'>) {
  await requireRole('admin')
  const sp = await props.searchParams
  const doc = typeof sp.po === 'string' ? await loadPo(await createClient(), sp.po) : null
  if (!doc) notFound()
  return (
    <div className="max-w-3xl">
      <PageHeader title={`Enter supplier invoice for ${doc.po.po_no}`} description={`On behalf of ${doc.supplier.name}`} />
      <Card><CardContent className="pt-6">
        <SupplierInvoiceForm poId={doc.po.id} isAdmin action={enterSupplierInvoice}
          lines={doc.lines.map((l) => ({ id: l.id, description: l.description, qty: Number(l.qty), invoiced: l.invoiced, unit_cost: Number(l.unit_cost) }))} />
      </CardContent></Card>
    </div>
  )
}
