import Link from 'next/link'
import { notFound } from 'next/navigation'
import { money } from '@/lib/format'
import { StatusBadge } from '@/components/status-badge'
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
  const supabase = await createClient()
  if (typeof sp.po !== 'string') {
    // No PO chosen yet: list the POs that can still be invoiced.
    const { data: pos } = await supabase.from('purchase_orders')
      .select('id, po_no, status, total, suppliers(name)')
      .in('status', ['accepted', 'in_production', 'ready', 'received']).order('created_at', { ascending: false }).limit(200)
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader title="New supplier invoice" description="Choose the purchase order this invoice is for." />
        <Card><CardContent className="divide-y p-0">
          {(pos ?? []).length === 0 && <p className="p-6 text-sm text-muted-foreground">No accepted purchase orders to invoice. A supplier invoice always follows a PO (opening balances go through Settings → Import).</p>}
          {(pos ?? []).map((p) => (
            <Link key={p.id} href={`/supplier-invoices/new?po=${p.id}`} className="flex items-center justify-between gap-3 p-4 text-sm hover:bg-accent">
              <span><span className="font-medium">{p.po_no}</span> · {(p.suppliers as unknown as { name: string } | null)?.name}</span>
              <span className="flex items-center gap-3"><StatusBadge status={p.status} /><span className="tabular-nums">{money(p.total)}</span></span>
            </Link>
          ))}
        </CardContent></Card>
      </div>
    )
  }
  const doc = await loadPo(supabase, sp.po)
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
