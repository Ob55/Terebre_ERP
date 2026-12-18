import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { ReasonForm } from '@/components/reason-form'
import { reverseGrn } from '../actions'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export default async function GrnPage(props: PageProps<'/grn/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const sp = await props.searchParams
  const { data: g } = await (await createClient()).from('goods_received')
    .select('*, purchase_orders(id, po_no, status, suppliers(name)), grn_lines(id, qty, po_lines(description, qty))').eq('id', id).maybeSingle()
  if (!g) notFound()
  const po = g.purchase_orders as unknown as { id: string; po_no: string; status: string; suppliers: { name: string } }
  type Line = { id: string; qty: number; po_lines: { description: string; qty: number } }
  // A reversed GRN keeps a copy of what it had received.
  const lines: Line[] = g.reversed_at
    ? ((g.reversed_lines ?? []) as { po_line_id: string; description: string; qty: number }[]).map((l) => ({ id: l.po_line_id, qty: l.qty, po_lines: { description: l.description, qty: NaN } }))
    : (g.grn_lines as unknown as Line[])
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={`Goods received ${g.grn_no}`} description={`${po.suppliers.name} · ${dateTime(g.received_at)}`} />
      {sp.new && <div role="status" className="rounded-lg border border-primary bg-accent p-4 text-sm">Recorded. Stock has been updated{po.status === 'received' ? ' and the PO is fully received' : ''}.</div>}
      {g.reversed_at && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">Reversed {dateTime(g.reversed_at)}: {g.reverse_reason}. The stock below was taken back out.</div>}
      <Card><CardContent className="space-y-4 pt-6 text-sm">
        <p>Against <Link href={`/purchase-orders/${po.id}`} className="font-medium underline">{po.po_no}</Link></p>
        <Table>
          <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received here</TableHead></TableRow></TableHeader>
          <TableBody>{lines.map((l) => (
            <TableRow key={l.id}><TableCell>{l.po_lines.description}</TableCell><TableCell className="text-right">{Number.isNaN(l.po_lines.qty) ? '—' : Number(l.po_lines.qty)}</TableCell><TableCell className="text-right font-medium">{Number(l.qty)}</TableCell></TableRow>
          ))}</TableBody>
        </Table>
        {g.notes && <p><span className="text-muted-foreground">Notes:</span> {g.notes}</p>}
        {g.is_manual && <p><span className="text-muted-foreground">Manual entry:</span> {g.manual_reason}</p>}
      </CardContent></Card>
      {!g.reversed_at && me.role === 'admin' && !['closed', 'cancelled'].includes(po.status) && (
        <ReasonForm action={reverseGrn} id={g.id} button="Reverse this GRN"
          explain="For goods recorded by mistake (wrong quantity or wrong PO). The stock is taken back out and the PO lines reopen, so the goods can be received again correctly." />
      )}
    </div>
  )
}
