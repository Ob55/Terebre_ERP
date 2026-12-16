import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileDown, PackageCheck, Pencil, FileInput } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadPo } from '@/lib/data/po'
import { date, dateTime, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PoStatusActions } from './po-actions'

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

  return (
    <div className="space-y-6">
      <PageHeader title={`Purchase order ${po.po_no}`} description={`${supplier.name} · ${money(po.total)}`}>
        <StatusBadge status={st} className="text-sm" />
        <a href={`/api/purchase-orders/${id}/pdf`} target="_blank" className={buttonVariants({ variant: 'outline' })}><FileDown /> PDF</a>
        {canWrite && st === 'draft' && <Link href={`/purchase-orders/${id}/edit`} className={buttonVariants({ variant: 'outline' })}><Pencil /> Edit</Link>}
        {canWrite && receivable && <Link href={`/grn/new?po=${id}`} className={buttonVariants()}><PackageCheck /> Receive goods</Link>}
        {isAdmin && invoiceable && <Link href={`/supplier-invoices/new?po=${id}`} className={buttonVariants({ variant: 'outline' })}><FileInput /> Enter supplier invoice</Link>}
      </PageHeader>

      {po.rejected_reason && st === 'rejected' && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">Rejected by supplier: {po.rejected_reason}</div>}

      <Card>
        <CardContent className="grid gap-4 pt-6 text-sm sm:grid-cols-4">
          {[['Supplier', <Link key="s" href={`/suppliers/${supplier.id}`} className="font-medium hover:underline">{supplier.name}</Link>],
            ['PO date', date(po.txn_date)], ['Required by', date(po.required_date) || '—'],
            ['Sent', po.submitted_at ? dateTime(po.submitted_at) : 'Not yet'], ['Accepted', po.accepted_at ? dateTime(po.accepted_at) : '—']].map(([k, v]) => (
            <div key={String(k)}><p className="text-muted-foreground">{k}</p><div className="font-medium">{v}</div></div>
          ))}
          {po.notes && <div className="sm:col-span-4"><p className="text-muted-foreground">Notes</p><p>{po.notes}</p></div>}
          {po.is_manual && <div className="sm:col-span-4"><p className="text-muted-foreground">Manual entry</p><p>{po.manual_reason}</p></div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received</TableHead>
              <TableHead className="text-right">Invoiced</TableHead><TableHead className="text-right">Unit cost</TableHead><TableHead className="text-right">Amount</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.id}>
                  <TableCell><p className="font-medium">{l.description}</p>{l.recipe_text && <p className="text-xs text-muted-foreground">Formulation: {l.recipe_text}</p>}</TableCell>
                  <TableCell className="text-right tabular-nums">{Number(l.qty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.received}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.invoiced}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.unit_cost)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {(moves.length > 0 || isAdmin) && st !== 'closed' && (
        <Card>
          <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
          <CardContent><PoStatusActions poId={id} moves={moves} overrides={isAdmin ? ALL.filter((s) => s !== st) : []} /></CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Goods received</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {(grns ?? []).length === 0 ? <p className="text-muted-foreground">Nothing received yet.</p> : grns!.map((g) => (
              <p key={g.id}><Link href={`/grn/${g.id}`} className="font-medium hover:underline">{g.grn_no}</Link> · {dateTime(g.received_at)}{g.notes ? ` · ${g.notes}` : ''}</p>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Supplier invoices</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {(invs ?? []).length === 0 ? <p className="text-muted-foreground">No invoice yet.</p> : invs!.map((i) => (
              <p key={i.id} className="flex items-center gap-2"><Link href={`/supplier-invoices/${i.id}`} className="font-medium hover:underline">{i.inv_no}</Link>
                {i.supplier_ref && <span className="text-muted-foreground">({i.supplier_ref})</span>} {money(i.total)} <StatusBadge status={i.status} /></p>
            ))}
          </CardContent>
        </Card>
      </div>
      <Link href={`/audit?table=purchase_orders&record=${id}`} className="block text-xs underline">History</Link>
    </div>
  )
}
