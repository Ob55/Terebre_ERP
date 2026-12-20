import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ReceiveButton } from './receive-button'

export default async function DeliveryNotePage(props: PageProps<'/delivery-notes/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: dn }, { data: lines }] = await Promise.all([
    supabase.from('delivery_notes').select('*, customers(id, full_name, customer_no), sales_orders(id, so_no), invoices(id, invoice_no)').eq('id', id).maybeSingle(),
    supabase.from('dn_lines').select('id, description, unit, ordered, delivered, so_line_id').eq('dn_id', id).order('created_at'),
  ])
  if (!dn) notFound()
  const c = dn.customers as unknown as { id: string; full_name: string; customer_no: string }
  const so = dn.sales_orders as unknown as { id: string; so_no: string }
  const inv = dn.invoices as unknown as { id: string; invoice_no: string } | null
  const canWrite = me.role !== 'viewer'

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title={`Delivery note ${dn.dn_no}`} description={`${date(dn.delivery_date)} · ${c.full_name}`}>
        <StatusBadge status={dn.status} />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Customer</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Linked documents</p>
          <p>Order: <Link href={`/sales-orders/${so.id}`} className="hover:underline">{so.so_no}</Link></p>
          {inv && <p>Invoice: <Link href={`/invoices/${inv.id}`} className="hover:underline">{inv.invoice_no}</Link></p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Delivery</p>
          {dn.delivered_by && <p>Delivered by: {dn.delivered_by}</p>}
          {dn.delivery_address && <p>Address: {dn.delivery_address}</p>}
          {dn.received_at && <p>Received: {dateTime(dn.received_at)}</p>}
          {dn.received_by_name && <p>Signed by: {dn.received_by_name}</p>}
          {canWrite && dn.status !== 'delivered' && <ReceiveButton dnId={dn.id} />}
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead><TableHead>Unit</TableHead>
                <TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(lines ?? []).map((l) => {
                const outstanding = Number(l.ordered) - Number(l.delivered)
                return (
                  <TableRow key={l.id}>
                    <TableCell>{l.description}</TableCell>
                    <TableCell>{l.unit}</TableCell>
                    <TableCell className="text-right">{Number(l.ordered)}</TableCell>
                    <TableCell className="text-right">{Number(l.delivered)}</TableCell>
                    <TableCell className="text-right">{outstanding > 0 ? outstanding : '—'}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {dn.notes && <p className="mt-4 text-sm"><span className="text-muted-foreground">Notes: </span>{dn.notes}</p>}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Link href={`/api/delivery-notes/${dn.id}/pdf`} target="_blank" className="text-sm underline">View PDF</Link>
        <Link href={`/api/delivery-notes/${dn.id}/pdf?download`} className="text-sm underline">Download PDF</Link>
      </div>
    </div>
  )
}
