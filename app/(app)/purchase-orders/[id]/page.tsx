import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileDown, PackageCheck, Pencil, FileInput } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadPo } from '@/lib/data/po'
import { date, dateTime, money } from '@/lib/format'
import { StatusBadge } from '@/components/status-badge'
import { buttonVariants } from '@/components/ui/button'
import { PoStatusActions } from './po-actions'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Facts, HistoryLink, Notice, Panel, RecordHero, Split, Sums, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

const ALL = ['draft', 'submitted', 'accepted', 'rejected', 'in_production', 'ready', 'received', 'closed', 'cancelled']

export default async function PoPage(props: PageProps<'/purchase-orders/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [doc, { data: grns }, { data: invs }] = await Promise.all([
    loadPo(supabase, id),
    supabase.from('goods_received').select('id, grn_no, received_at, notes').eq('po_id', id).order('received_at'),
    supabase.from('supplier_invoices').select('id, inv_no, supplier_ref, total, amount_paid, status').eq('po_id', id).order('created_at'),
  ])
  if (!doc) notFound()
  const { po, supplier, lines } = doc
  const isAdmin = me.role === 'admin'
  const canWrite = me.role !== 'viewer'
  const st = po.status

  // Moves a staff member can make here (supplier moves are for Admin acting on the supplier's behalf).
  const moves: { status: string; label: string; needsReason?: boolean; variant?: 'outline' | 'destructive' | 'default' }[] = []
  if (canWrite) {
    if (st === 'draft') moves.push({ status: 'submitted', label: 'Send to supplier', variant: 'default' }, { status: 'cancelled', label: 'Cancel PO', variant: 'destructive' })
    if (st === 'submitted') moves.push({ status: 'cancelled', label: 'Cancel PO', variant: 'destructive' })
    if (st === 'rejected') moves.push({ status: 'draft', label: 'Back to draft to revise' })
    if (st === 'received') moves.push({ status: 'closed', label: 'Close PO' })
    if (isAdmin && st === 'submitted') moves.push({ status: 'accepted', label: 'Accept for supplier' }, { status: 'rejected', label: 'Reject for supplier', needsReason: true })
    if (isAdmin && st === 'accepted') moves.push({ status: 'in_production', label: 'Mark in production' })
    if (isAdmin && ['accepted', 'in_production'].includes(st)) moves.push({ status: 'ready', label: 'Mark ready' })
  }
  const receivable = ['accepted', 'in_production', 'ready'].includes(st) || (st === 'received' && lines.some((l) => l.received < l.qty))
  const invoiceable = ['accepted', 'in_production', 'ready', 'received'].includes(st) && lines.some((l) => l.invoiced < l.qty)

  const light = 'h-11 border-white/25 bg-transparent text-[15px] text-white shadow-none hover:bg-white/10 hover:text-white'

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/purchase-orders', label: 'Purchase orders' }} label={`Purchase order ${po.po_no}`} title={supplier.name} status={st}
        meta={[date(po.txn_date), po.required_date && `needed by ${date(po.required_date)}`]} amountLabel="Order total" amount={money(po.total)} struck={st === 'cancelled'}>
        {canWrite && receivable && <Link href={`/grn/new?po=${id}`} className={buttonVariants({ className: 'h-11 text-[15px]' })}><PackageCheck /> Receive goods</Link>}
        {isAdmin && invoiceable && <Link href={`/supplier-invoices/new?po=${id}`} className={buttonVariants({ variant: 'outline', className: light })}><FileInput /> Enter supplier invoice</Link>}
        {canWrite && st === 'draft' && <Link href={`/purchase-orders/${id}/edit`} className={buttonVariants({ variant: 'outline', className: light })}><Pencil /> Edit</Link>}
        <a href={`/api/purchase-orders/${id}/pdf`} target="_blank" className={buttonVariants({ variant: 'outline', className: light })}><FileDown /> PDF</a>
      </RecordHero>
      {po.rejected_reason && st === 'rejected' && <Notice tone="bad">Rejected by supplier: {po.rejected_reason}</Notice>}

      <Split aside={<>
        <Panel title="Goods received">
          {(grns ?? []).length === 0 ? <p className="text-muted-foreground">Nothing received yet.</p> : (
            <ul className="divide-y">{grns!.map((g) => (
              <li key={g.id} className="py-3 first:pt-0 last:pb-0"><Link href={`/grn/${g.id}`} className={recordLink}>{g.grn_no}</Link><span className="block text-sm text-muted-foreground">{[dateTime(g.received_at), g.notes].filter(Boolean).join(', ')}</span></li>
            ))}</ul>
          )}
        </Panel>
        <Panel title="Supplier invoices">
          {(invs ?? []).length === 0 ? <p className="text-muted-foreground">No invoice yet.</p> : (
            <ul className="divide-y">{invs!.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                <span><Link href={`/supplier-invoices/${i.id}`} className={recordLink}>{i.inv_no}</Link><span className="block text-sm text-muted-foreground">{[money(i.total), i.supplier_ref].filter(Boolean).join(', ')}</span></span>
                <StatusBadge status={i.status} />
              </li>
            ))}</ul>
          )}
        </Panel>
        <Panel title="Details">
          <Facts items={[
            ['Supplier', <Link key="s" href={`/suppliers/${supplier.id}`} className={recordLink}>{supplier.name}</Link>], ['PO date', date(po.txn_date)], ['Required by', date(po.required_date) || '—'],
            ['Sent', po.submitted_at ? dateTime(po.submitted_at) : 'Not yet'], ['Accepted', po.accepted_at ? dateTime(po.accepted_at) : '—'], ['Notes', po.notes], ['Manual entry', po.is_manual && po.manual_reason],
          ]} />
        </Panel>
        <HistoryLink table="purchase_orders" id={id} />
      </>}>
        <Panel title="Items">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received</TableHead>
              <TableHead className="text-right">Invoiced</TableHead><TableHead className="text-right">Unit cost</TableHead><TableHead className="text-right">Amount</TableHead>
            </TableRow></TableHeader>
            <PagedBody>
              {lines.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-normal"><p className="font-medium">{l.description}</p>{l.recipe_text && <p className="text-sm text-muted-foreground">Formulation: {l.recipe_text}</p>}</TableCell>
                  <TableCell className="text-right tabular-nums">{Number(l.qty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.received}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.invoiced}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.unit_cost)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                </TableRow>
              ))}
            </PagedBody>
          </Table>
          <Sums rows={[{ label: 'Total', value: money(po.total), bold: true }]} />
        </Panel>
        {(moves.length > 0 || isAdmin) && st !== 'closed' && <Panel title="Actions"><PoStatusActions poId={id} moves={moves} overrides={isAdmin ? ALL.filter((s) => s !== st) : []} /></Panel>}
      </Split>
    </div>
  )
}
