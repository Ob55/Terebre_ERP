import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileDown } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadPo } from '@/lib/data/po'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SupplierInvoiceForm } from '@/components/buy/supplier-invoice-form'
import { SupplierPoActions } from './po-actions'
import { supplierSubmitInvoice } from '../../actions'
import { PagedBody } from '@/components/pager'

export default async function SupplierPoPage(props: PageProps<'/supplier/po/[id]'>) {
  await requireRole('supplier')
  const { id } = await props.params
  const doc = await loadPo(await createClient(), id)   // RLS: only this supplier's non-draft POs
  if (!doc) notFound()
  const { po, lines } = doc
  const canInvoice = ['accepted', 'in_production', 'ready', 'received'].includes(po.status) && lines.some((l) => l.invoiced < Number(l.qty))
  return (
    <div className="space-y-6">
      <Link href="/supplier" className="text-sm underline">← All orders</Link>
      <PageHeader title={`Purchase order ${po.po_no}`} description={`${money(po.total)} · required by ${po.required_date ? date(po.required_date) : 'as agreed'}`}>
        <StatusBadge status={po.status} className="text-sm" />
        <a href={`/api/purchase-orders/${id}/pdf`} target="_blank" className={buttonVariants({ variant: 'outline' })}><FileDown /> PDF</a>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Unit cost</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <PagedBody>{lines.map((l) => (
              <TableRow key={l.id}>
                <TableCell><p className="font-medium">{l.description}</p>{l.recipe_text && <p className="text-xs text-muted-foreground">Formulation: {l.recipe_text}</p>}</TableCell>
                <TableCell className="text-right">{Number(l.qty)}</TableCell><TableCell className="text-right">{money(l.unit_cost)}</TableCell><TableCell className="text-right">{money(l.line_total)}</TableCell>
              </TableRow>
            ))}</PagedBody>
          </Table>
          {po.notes && <p className="mt-4 text-sm"><span className="text-muted-foreground">Notes from Terebra:</span> {po.notes}</p>}
        </CardContent>
      </Card>
      {['submitted', 'accepted', 'in_production'].includes(po.status) && (
        <Card><CardHeader><CardTitle>Update this order</CardTitle></CardHeader><CardContent><SupplierPoActions poId={id} status={po.status} /></CardContent></Card>
      )}
      {canInvoice && (
        <Card>
          <CardHeader><CardTitle>Raise an invoice</CardTitle></CardHeader>
          <CardContent>
            <SupplierInvoiceForm poId={id} action={supplierSubmitInvoice}
              lines={lines.map((l) => ({ id: l.id, description: l.description, qty: Number(l.qty), invoiced: l.invoiced, unit_cost: Number(l.unit_cost) }))} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
