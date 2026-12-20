import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DeliverButton } from './deliver-button'
import { CreateDnButton } from './create-dn-button'
import { ReasonForm } from '@/components/reason-form'
import { cancelOrder } from '../actions'

export default async function SalesOrderPage(props: PageProps<'/sales-orders/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: so }, { data: lines }, { data: invRow }, { data: dns }, { data: qtRow }] = await Promise.all([
    supabase.from('sales_orders').select('*, customers(id, full_name, customer_no)').eq('id', id).maybeSingle(),
    supabase.from('so_lines').select('id, description, qty, unit_price, discount, line_total, product_id, custom_mix_id').eq('so_id', id).order('created_at'),
    supabase.from('invoices').select('id, invoice_no, status, total, amount_paid, credited, due_date').eq('so_id', id).maybeSingle(),
    supabase.from('delivery_notes').select('id, dn_no, delivery_date, status').eq('so_id', id).order('created_at', { ascending: false }),
    supabase.from('quotations').select('id, quote_no').eq('so_id', id).maybeSingle(),
  ])
  if (!so) notFound()
  const inv = invRow && {
    ...invRow,
    balance: invRow.status === 'void' ? 0 : Number(invRow.total) - Number(invRow.amount_paid) - Number(invRow.credited),
  }
  const lineIds = (lines ?? []).map((l) => l.id)
  const [{ data: poLines }, { data: dnLines }] = await Promise.all([
    supabase.from('po_lines').select('so_line_id, purchase_orders(id, po_no, status)').in('so_line_id', lineIds),
    supabase.from('dn_lines').select('so_line_id, delivered').in('so_line_id', lineIds),
  ])
  const c = so.customers as unknown as { id: string; full_name: string; customer_no: string }
  const poFor = new Map((poLines ?? []).map((p) => [p.so_line_id, p.purchase_orders as unknown as { id: string; po_no: string; status: string }]))
  const deliveredFor = new Map<string, number>()
  for (const dl of dnLines ?? []) {
    deliveredFor.set(dl.so_line_id, (deliveredFor.get(dl.so_line_id) ?? 0) + Number(dl.delivered))
  }

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title={`Sales order ${so.so_no}`} description={`${date(so.txn_date)} · ${c.full_name} (${c.customer_no})`}>
        <StatusBadge status={so.status} />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Customer</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Invoice</p>
          {inv ? (<>
            <Link href={`/invoices/${inv.id}`} className="font-medium hover:underline">{inv.invoice_no}</Link>
            <div className="flex items-center gap-2"><StatusBadge status={inv.status} /><span className="tabular-nums">{money(inv.balance)} due {date(inv.due_date)}</span></div>
          </>) : <p>—</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Source</p>
          {qtRow ? <Link href={`/quotations/${qtRow.id}`} className="hover:underline">From {qtRow.quote_no}</Link> : <p>Direct order</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-2">
          <p className="text-muted-foreground">Delivery</p>
          {so.status === 'delivered' && <p>Delivered {dateTime(so.delivered_at)}</p>}
          {so.status === 'cancelled' && <p>Cancelled (invoice voided){so.cancel_reason ? `: ${so.cancel_reason}` : ''}</p>}
          {so.status === 'open' && me.role !== 'viewer' && <DeliverButton soId={so.id} unpaid={!!inv && inv.status !== 'paid'} />}
          {so.status === 'open' && me.role !== 'viewer' && (
            <ReasonForm action={cancelOrder} id={so.id} button="Cancel order"
              explain="Before delivery only. The invoice is voided (its number stays used) and reserved stock is released. If money was paid, unmatch it first." />
          )}
          {so.status === 'open' && me.role === 'viewer' && <p>Not yet delivered</p>}
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Unit price</TableHead><TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <TableBody>
              {(lines ?? []).map((l) => {
                const po = poFor.get(l.id)
                return (
                  <TableRow key={l.id}>
                    <TableCell>
                      {l.custom_mix_id ? <Link href={`/custom-mixes/${l.custom_mix_id}`} className="hover:underline">{l.description}</Link> : l.description}
                      {po && <span className="ml-2 text-xs text-muted-foreground">on {po.po_no} ({po.status.replace('_', ' ')})</span>}
                    </TableCell>
                    <TableCell className="text-right">{Number(l.qty)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(l.unit_price)}</TableCell>
                    <TableCell className="text-right tabular-nums">{Number(l.discount) ? money(l.discount) : ''}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {Number(so.order_discount) > 0 && <p className="mt-2 text-right text-sm">Order discount −{money(so.order_discount)}</p>}
          {so.notes && <p className="mt-4 text-sm"><span className="text-muted-foreground">Notes: </span>{so.notes}</p>}
          {so.is_manual && <p className="mt-2 text-xs text-muted-foreground">Manual entry: {so.manual_reason}</p>}
        </CardContent>
      </Card>

      {(dns ?? []).length > 0 && (
        <Card>
          <CardHeader><CardTitle>Delivery notes</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>DN</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {(dns ?? []).map((d) => (
                  <TableRow key={d.id}>
                    <TableCell><Link href={`/delivery-notes/${d.id}`} className="hover:underline">{d.dn_no}</Link></TableCell>
                    <TableCell>{date(d.delivery_date)}</TableCell>
                    <TableCell><StatusBadge status={d.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {(so.status === 'open' || so.status === 'part_delivered') && me.role !== 'viewer' && (
        <CreateDnButton soId={so.id} soLines={(lines ?? []).map((l) => ({
          id: l.id, description: l.description, qty: Number(l.qty), delivered: deliveredFor.get(l.id) ?? 0,
        }))} />
      )}
    </div>
  )
}
