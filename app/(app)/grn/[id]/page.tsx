import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export default async function GrnPage(props: PageProps<'/grn/[id]'>) {
  await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const sp = await props.searchParams
  const { data: g } = await (await createClient()).from('goods_received')
    .select('*, purchase_orders(id, po_no, status, suppliers(name)), grn_lines(id, qty, po_lines(description, qty))').eq('id', id).maybeSingle()
  if (!g) notFound()
  const po = g.purchase_orders as unknown as { id: string; po_no: string; status: string; suppliers: { name: string } }
  const lines = g.grn_lines as unknown as { id: string; qty: number; po_lines: { description: string; qty: number } }[]
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={`Goods received ${g.grn_no}`} description={`${po.suppliers.name} · ${dateTime(g.received_at)}`} />
      {sp.new && <div role="status" className="rounded-lg border border-primary bg-accent p-4 text-sm">Recorded. Stock has been updated{po.status === 'received' ? ' and the PO is fully received' : ''}.</div>}
      <Card><CardContent className="space-y-4 pt-6 text-sm">
        <p>Against <Link href={`/purchase-orders/${po.id}`} className="font-medium underline">{po.po_no}</Link></p>
        <Table>
          <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received here</TableHead></TableRow></TableHeader>
          <TableBody>{lines.map((l) => (
            <TableRow key={l.id}><TableCell>{l.po_lines.description}</TableCell><TableCell className="text-right">{Number(l.po_lines.qty)}</TableCell><TableCell className="text-right font-medium">{Number(l.qty)}</TableCell></TableRow>
          ))}</TableBody>
        </Table>
        {g.notes && <p><span className="text-muted-foreground">Notes:</span> {g.notes}</p>}
        {g.is_manual && <p><span className="text-muted-foreground">Manual entry:</span> {g.manual_reason}</p>}
      </CardContent></Card>
    </div>
  )
}
