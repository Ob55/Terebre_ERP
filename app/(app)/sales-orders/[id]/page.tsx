import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime, money } from '@/lib/format'
import { StatusBadge } from '@/components/status-badge'
import { DeliverButton } from './deliver-button'
import { CreateDnButton } from './create-dn-button'
import { ReasonForm } from '@/components/reason-form'
import { cancelOrder } from '../actions'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CustomerPanel, Facts, HistoryLink, Notice, Panel, RecordHero, Split, Sums, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'
import { displayPhone } from '@/lib/phone'

export default async function SalesOrderPage(props: PageProps<'/sales-orders/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: so }, { data: lines }, { data: invRow }, { data: dns }, { data: qtRow }] = await Promise.all([
    supabase.from('sales_orders').select('*, customers(id, full_name, customer_no, phone, email, location)').eq('id', id).maybeSingle(),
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
  const c = so.customers as unknown as { id: string; full_name: string; customer_no: string; phone: string | null; email: string | null; location: string | null }
  const poFor = new Map((poLines ?? []).map((p) => [p.so_line_id, p.purchase_orders as unknown as { id: string; po_no: string; status: string }]))
  const deliveredFor = new Map<string, number>()
  for (const dl of dnLines ?? []) {
    deliveredFor.set(dl.so_line_id, (deliveredFor.get(dl.so_line_id) ?? 0) + Number(dl.delivered))
  }

  const canWrite = me.role !== 'viewer', isOpen = so.status === 'open', fromWeb = so.source === 'web'
  const total = inv ? Number(inv.total) : (lines ?? []).reduce((s, l) => s + Number(l.line_total), 0) - Number(so.order_discount ?? 0)
  const canShip = (isOpen || so.status === 'part_delivered') && canWrite

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/sales-orders', label: 'Sales orders' }} label={`Sales order ${so.so_no}`} title={c.full_name} status={so.status}
        meta={[c.customer_no, date(so.txn_date), fromWeb ? 'from the website' : qtRow ? `from ${qtRow.quote_no}` : 'direct order']} amountLabel="Order total" amount={money(total)} struck={so.status === 'cancelled'} />
      {so.status === 'cancelled' && <Notice tone="bad">Cancelled (invoice voided){so.cancel_reason ? `: ${so.cancel_reason}` : ''}</Notice>}

      <Split aside={<>
        <Panel title="Delivery">
          <div className="space-y-4">
            <p>{so.status === 'delivered' ? `Delivered ${dateTime(so.delivered_at)}` : so.status === 'cancelled' ? 'Cancelled before delivery.' : so.status === 'part_delivered' ? 'Part of this order is delivered.' : 'Not yet delivered.'}</p>
            {isOpen && canWrite && <DeliverButton soId={so.id} unpaid={!!inv && inv.status !== 'paid'} />}
            {canShip && <CreateDnButton soId={so.id} soLines={(lines ?? []).map((l) => ({ id: l.id, description: l.description, qty: Number(l.qty), delivered: deliveredFor.get(l.id) ?? 0 }))} />}
            {(dns ?? []).length > 0 && (
              <ul className="divide-y border-t">
                {(dns ?? []).map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 last:pb-0">
                    <span><Link href={`/delivery-notes/${d.id}`} className={recordLink}>{d.dn_no}</Link><span className="block text-sm text-muted-foreground">{date(d.delivery_date)}</span></span>
                    <StatusBadge status={d.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
        {inv && (
          <Panel title="Invoice" action={<StatusBadge status={inv.status} />}>
            <p><Link href={`/invoices/${inv.id}`} className={recordLink}>{inv.invoice_no}</Link></p>
            <Sums rows={[
              { label: 'Total', value: money(inv.total) }, { label: 'Paid', value: money(inv.amount_paid) },
              Number(inv.credited) > 0 && { label: 'Credited', value: money(inv.credited) },
              { label: inv.balance > 0 ? `Still to pay, due ${date(inv.due_date)}` : 'Still to pay', value: money(inv.balance), bold: true },
            ]} />
          </Panel>
        )}
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no, displayPhone(c.phone), c.email, c.location]} />
        <HistoryLink table="sales_orders" id={so.id} />
      </>}>
        <Panel title="Items">
          <Table>
            <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Delivered</TableHead><TableHead className="text-right">Unit price</TableHead><TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <PagedBody>
              {(lines ?? []).map((l) => {
                const po = poFor.get(l.id)
                return (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-normal font-medium">
                      {l.custom_mix_id ? <Link href={`/custom-mixes/${l.custom_mix_id}`} className={recordLink}>{l.description}</Link> : l.description}
                      {po && <span className="block text-sm font-normal text-muted-foreground">On <Link href={`/purchase-orders/${po.id}`} className="underline underline-offset-4">{po.po_no}</Link> ({po.status.replace('_', ' ')})</span>}
                    </TableCell>
                    <TableCell className="text-right">{Number(l.qty)}</TableCell>
                    <TableCell className="text-right">{so.status === 'delivered' ? Number(l.qty) : deliveredFor.get(l.id) ?? 0}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(l.unit_price)}</TableCell>
                    <TableCell className="text-right tabular-nums">{Number(l.discount) ? money(l.discount) : ''}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                  </TableRow>
                )
              })}
            </PagedBody>
          </Table>
          <Sums rows={[Number(so.order_discount) > 0 && { label: 'Order discount', value: `−${money(so.order_discount)}` }, { label: 'Total', value: money(total), bold: true }]} />
        </Panel>

        <Panel title="Order details">
          <Facts wide items={[
            ['Order date', date(so.txn_date)], ['Where it came from', fromWeb ? 'The website' : qtRow ? <Link href={`/quotations/${qtRow.id}`} className={recordLink}>{qtRow.quote_no}</Link> : 'Direct order'],
            ['Delivered', so.delivered_at && dateTime(so.delivered_at)], ['Notes', so.notes], ['Manual entry', so.is_manual && so.manual_reason],
          ]} />
        </Panel>

        {isOpen && canWrite && (
          <Panel title="Cancel this order">
            <ReasonForm action={cancelOrder} id={so.id} button="Cancel order"
              explain="Before delivery only. The invoice is voided (its number stays used) and reserved stock is released. If money was paid, unmatch it first." />
          </Panel>
        )}
      </Split>
    </div>
  )
}
