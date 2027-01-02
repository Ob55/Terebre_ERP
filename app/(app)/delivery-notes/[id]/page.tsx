import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime } from '@/lib/format'
import { AssignRiderForm, DispatchButton, OutForDeliveryButton, DeliverForm, FailForm } from './tracking-actions'
import { ReceiveButton } from './receive-button'
import { DnSendButton } from './dn-send-button'
import { cn } from '@/lib/utils'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Check, Package, Send, Truck } from 'lucide-react'
import { CustomerPanel, Facts, Notice, Panel, RecordHero, Split, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

const STEPS = [
  { key: 'pending', label: 'Packed', icon: Package },
  { key: 'dispatched', label: 'Dispatched', icon: Send },
  { key: 'out_for_delivery', label: 'Out for delivery', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: Check },
] as const

function statusIndex(status: string) {
  if (status === 'failed') return -1
  const idx = STEPS.findIndex((s) => s.key === status)
  return idx === -1 ? 0 : idx
}

export default async function DeliveryNotePage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: dn }, { data: lines }, { data: riders }, { data: zones }] = await Promise.all([
    supabase.from('delivery_notes')
      .select('*, customers(id, full_name, customer_no), sales_orders(id, so_no), invoices(id, invoice_no), riders(id, full_name, phone)')
      .eq('id', id).maybeSingle(),
    supabase.from('dn_lines').select('id, description, unit, ordered, delivered, so_line_id').eq('dn_id', id).order('created_at'),
    supabase.from('riders').select('id, full_name').eq('active', true).order('full_name'),
    supabase.from('delivery_zones').select('id, name, fee').eq('active', true).order('name'),
  ])
  if (!dn) notFound()
  const c = dn.customers as unknown as { id: string; full_name: string; customer_no: string }
  const so = dn.sales_orders as unknown as { id: string; so_no: string }
  const inv = dn.invoices as unknown as { id: string; invoice_no: string } | null
  const rider = dn.riders as unknown as { id: string; full_name: string; phone: string } | null
  const canWrite = me.role !== 'viewer'
  const status = dn.status as string
  const idx = statusIndex(status)
  const isFailed = status === 'failed'
  const isDone = status === 'delivered'

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/delivery-notes', label: 'Delivery notes' }} label={`Delivery note ${dn.dn_no}`} title={c.full_name} status={status}
        meta={[c.customer_no, date(dn.delivery_date), rider && `rider ${rider.full_name}`]} amountLabel={dn.delivery_code ? 'Delivery code' : undefined} amount={dn.delivery_code ?? undefined} />
      {isFailed && <Notice tone="bad">Delivery failed{dn.failed_reason ? `: ${dn.failed_reason}` : ''}. Attempts: {dn.failed_count ?? 1}</Notice>}

      <Panel>
        <ol className="flex">
          {STEPS.map((step, i) => {
            const done = !isFailed && idx >= i, StepIcon = step.icon
            return (
              <li key={step.key} aria-current={!isFailed && idx === i ? 'step' : undefined} className="relative flex flex-1 flex-col items-center gap-2 text-center">
                {i > 0 && <span aria-hidden className={cn('absolute right-1/2 top-[21px] h-0.5 w-full', done ? 'bg-[#4A8C2A]' : 'bg-border')} />}
                <span className={cn('relative grid size-11 place-items-center rounded-full', done ? 'bg-[#4A8C2A] text-white' : 'border-2 bg-card text-muted-foreground')}><StepIcon className="size-5" /></span>
                <span className={cn('text-sm md:text-[15px]', done ? 'font-medium' : 'text-muted-foreground')}>{step.label}</span>
              </li>
            )
          })}
        </ol>
      </Panel>

      <Split aside={<>
        <Panel title="Document">
          {canWrite ? <DnSendButton dnId={dn.id} sent={Boolean(dn.sent_at)} /> : (
            <p className="flex gap-5"><Link href={`/api/delivery-notes/${dn.id}/pdf`} target="_blank" className={recordLink}>View PDF</Link><Link href={`/api/delivery-notes/${dn.id}/pdf?download`} className={recordLink}>Download PDF</Link></p>
          )}
        </Panel>
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no, dn.delivery_address]} />
        <Panel title="Details">
          <Facts items={[
            ['Order', so && <Link href={`/sales-orders/${so.id}`} className={recordLink}>{so.so_no}</Link>], ['Invoice', inv && <Link href={`/invoices/${inv.id}`} className={recordLink}>{inv.invoice_no}</Link>],
            ['Rider', rider && `${rider.full_name} (${rider.phone})`], ['Option', dn.delivery_option && <span className="capitalize">{dn.delivery_option}</span>],
            ['Dispatched', dn.dispatched_at && dateTime(dn.dispatched_at)], ['Received', dn.received_at && dateTime(dn.received_at)], ['Signed by', dn.received_by_name],
          ]} />
        </Panel>
      </>}>
        {canWrite && !isDone && (
          <Panel title="Delivery actions">
            <div className="space-y-5">
              {!rider && <AssignRiderForm dnId={dn.id} riders={riders ?? []} zones={zones ?? []} />}
              {(status === 'pending' || status === 'partial' || isFailed) && (
                <div className="flex flex-wrap items-start gap-6">
                  <DispatchButton dnId={dn.id} />
                  <div className="space-y-1.5"><p className="text-muted-foreground">Picked up at the office? No dispatch needed.</p><ReceiveButton dnId={dn.id} /></div>
                </div>
              )}
              {status === 'dispatched' && <div className="flex flex-wrap gap-2"><OutForDeliveryButton dnId={dn.id} /><DeliverForm dnId={dn.id} hasCode={!!dn.delivery_code} /></div>}
              {status === 'out_for_delivery' && <DeliverForm dnId={dn.id} hasCode={!!dn.delivery_code} />}
              {(status === 'dispatched' || status === 'out_for_delivery') && <FailForm dnId={dn.id} />}
            </div>
          </Panel>
        )}
        <Panel title="Items">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Item</TableHead><TableHead>Unit</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Delivered</TableHead><TableHead className="text-right">Outstanding</TableHead>
            </TableRow></TableHeader>
            <PagedBody>
              {(lines ?? []).map((l) => {
                const outstanding = Number(l.ordered) - Number(l.delivered)
                return (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                    <TableCell>{l.unit}</TableCell>
                    <TableCell className="text-right">{Number(l.ordered)}</TableCell>
                    <TableCell className="text-right">{Number(l.delivered)}</TableCell>
                    <TableCell className="text-right">{outstanding > 0 ? outstanding : '—'}</TableCell>
                  </TableRow>
                )
              })}
            </PagedBody>
          </Table>
          {dn.notes && <p className="mt-5"><span className="text-muted-foreground">Notes: </span>{dn.notes}</p>}
        </Panel>
      </Split>
    </div>
  )
}
