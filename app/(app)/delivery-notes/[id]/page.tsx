import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Check, Clock, Package, Send, Truck, X } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AssignRiderForm, DispatchButton, OutForDeliveryButton, DeliverForm, FailForm } from './tracking-actions'
import { ReceiveButton } from './receive-button'
import { DnSendButton } from './dn-send-button'
import { cn } from '@/lib/utils'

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
    <div className="max-w-5xl space-y-6">
      <PageHeader title={`Delivery note ${dn.dn_no}`} description={`${date(dn.delivery_date)} · ${c.full_name}`}>
        <StatusBadge status={status} />
      </PageHeader>

      {/* Status timeline */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-0">
            {STEPS.map((step, i) => {
              const done = !isFailed && idx >= i
              const current = !isFailed && idx === i
              const StepIcon = step.icon
              return (
                <div key={step.key} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <div className={cn(
                      'grid size-10 place-items-center rounded-full border-2 transition-colors',
                      done ? 'border-green-600 bg-green-600 text-white' :
                      current ? 'border-green-600 bg-white text-green-600' :
                      'border-muted-foreground/30 bg-muted text-muted-foreground/50'
                    )}>
                      <StepIcon className="size-5" />
                    </div>
                    <span className={cn('text-xs font-medium', done || current ? 'text-foreground' : 'text-muted-foreground')}>{step.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={cn('mx-2 h-0.5 flex-1 rounded-full', done && idx > i ? 'bg-green-600' : 'bg-muted')} />
                  )}
                </div>
              )
            })}
          </div>
          {isFailed && (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              <X className="size-4 shrink-0" />
              <span>Delivery failed{dn.failed_reason ? `: ${dn.failed_reason}` : ''}. Attempts: {dn.failed_count ?? 1}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Customer</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
          {dn.delivery_address && <p className="text-muted-foreground">{dn.delivery_address}</p>}
        </CardContent></Card>

        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Linked documents</p>
          <p>Order: <Link href={`/sales-orders/${so.id}`} className="hover:underline">{so.so_no}</Link></p>
          {inv && <p>Invoice: <Link href={`/invoices/${inv.id}`} className="hover:underline">{inv.invoice_no}</Link></p>}
        </CardContent></Card>

        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Delivery details</p>
          {rider && <p>Rider: <span className="font-medium">{rider.full_name}</span> ({rider.phone})</p>}
          {dn.delivery_option && <p>Option: <span className="capitalize">{dn.delivery_option}</span></p>}
          {dn.delivery_code && <p>Code: <span className="font-mono font-bold text-lg">{dn.delivery_code}</span></p>}
          {dn.dispatched_at && <p><Clock className="inline size-3 mr-1" />Dispatched: {dateTime(dn.dispatched_at)}</p>}
          {dn.received_at && <p><Check className="inline size-3 mr-1" />Received: {dateTime(dn.received_at)}</p>}
          {dn.received_by_name && <p>Signed by: {dn.received_by_name}</p>}
        </CardContent></Card>
      </div>

      {/* Action panels for staff */}
      {canWrite && !isDone && (
        <Card>
          <CardHeader><CardTitle>Delivery actions</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!rider && (
              <AssignRiderForm dnId={dn.id} riders={riders ?? []} zones={zones ?? []} />
            )}
            {(status === 'pending' || status === 'partial' || isFailed) && (
              <div className="flex flex-wrap items-start gap-6">
                <DispatchButton dnId={dn.id} />
                <div className="space-y-1.5"><p className="text-sm text-muted-foreground">Picked up at the office? No dispatch needed.</p><ReceiveButton dnId={dn.id} /></div>
              </div>
            )}
            {status === 'dispatched' && (
              <div className="flex flex-wrap gap-2">
                <OutForDeliveryButton dnId={dn.id} />
                <DeliverForm dnId={dn.id} hasCode={!!dn.delivery_code} />
              </div>
            )}
            {status === 'out_for_delivery' && (
              <DeliverForm dnId={dn.id} hasCode={!!dn.delivery_code} />
            )}
            {(status === 'dispatched' || status === 'out_for_delivery') && (
              <FailForm dnId={dn.id} />
            )}
          </CardContent>
        </Card>
      )}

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

      {canWrite
        ? <DnSendButton dnId={dn.id} sent={Boolean(dn.sent_at)} />
        : (
          <div className="flex gap-2">
            <Link href={`/api/delivery-notes/${dn.id}/pdf`} target="_blank" className="text-sm underline">View PDF</Link>
            <Link href={`/api/delivery-notes/${dn.id}/pdf?download`} className="text-sm underline">Download PDF</Link>
          </div>
        )}
    </div>
  )
}
