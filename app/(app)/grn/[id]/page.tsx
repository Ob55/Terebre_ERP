import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { ReasonForm } from '@/components/reason-form'
import { reverseGrn } from '../actions'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Facts, Notice, Panel, RecordHero, Split, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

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
    <div className="space-y-6">
      <RecordHero back={{ href: '/grn', label: 'Goods received' }} label={`Goods received ${g.grn_no}`} title={po.suppliers.name} status={g.reversed_at ? 'reversal' : 'received'}
        meta={[dateTime(g.received_at), `against ${po.po_no}`]} amountLabel="Units received" amount={lines.reduce((s, l) => s + Number(l.qty), 0).toLocaleString('en-KE')} struck={!!g.reversed_at} />
      {sp.new && <Notice>Recorded. Stock has been updated{po.status === 'received' ? ' and the PO is fully received' : ''}.</Notice>}
      {g.reversed_at && <Notice tone="bad">Reversed {dateTime(g.reversed_at)}: {g.reverse_reason}. The stock below was taken back out.</Notice>}
      <Split aside={<>
        <Panel title="Details">
          <Facts items={[
            ['Purchase order', <Link key="p" href={`/purchase-orders/${po.id}`} className={recordLink}>{po.po_no}</Link>], ['Supplier', po.suppliers.name], ['Received', dateTime(g.received_at)],
            ['Notes', g.notes], ['Manual entry', g.is_manual && g.manual_reason],
          ]} />
        </Panel>
        {!g.reversed_at && me.role === 'admin' && !['closed', 'cancelled'].includes(po.status) && (
          <Panel title="Correct a mistake">
            <ReasonForm action={reverseGrn} id={g.id} button="Reverse this GRN"
              explain="For goods recorded by mistake (wrong quantity or wrong PO). The stock is taken back out and the PO lines reopen, so the goods can be received again correctly." />
          </Panel>
        )}
      </>}>
        <Panel title="Items">
          <Table>
            <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received here</TableHead></TableRow></TableHeader>
            <PagedBody>{lines.map((l) => (
              <TableRow key={l.id}><TableCell className="whitespace-normal font-medium">{l.po_lines.description}</TableCell><TableCell className="text-right">{Number.isNaN(l.po_lines.qty) ? '—' : Number(l.po_lines.qty)}</TableCell><TableCell className="text-right font-medium">{Number(l.qty)}</TableCell></TableRow>
            ))}</PagedBody>
          </Table>
        </Panel>
      </Split>
    </div>
  )
}
