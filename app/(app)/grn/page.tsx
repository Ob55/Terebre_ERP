import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function GrnListPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { data } = await (await createClient()).from('goods_received')
    .select('id, grn_no, received_at, notes, is_manual, reversed_at, purchase_orders(po_no, suppliers(name)), grn_lines(qty)')
    .order('received_at', { ascending: false }).limit(2000)
  const rows: Row[] = (data ?? []).map((g) => {
    const po = g.purchase_orders as unknown as { po_no: string; suppliers: { name: string } } | null
    return {
      id: g.id, _href: `/grn/${g.id}`, grn_no: g.grn_no, received: g.received_at, po: po?.po_no ?? '', supplier: po?.suppliers?.name ?? '',
      units: (g.grn_lines as { qty: number }[]).reduce((s, l) => s + Number(l.qty), 0), notes: g.reversed_at ? `REVERSED${g.notes ? ` · ${g.notes}` : ''}` : g.notes,
    }
  })
  return (
    <div>
      <PageHeader title="Goods received" description="Every delivery counted in. Saving a GRN raises stock.">
        {me.role !== 'viewer' && <Link href="/grn/new" className={buttonVariants()}><Plus /> Receive goods</Link>}
      </PageHeader>
      <DataTable filename="goods-received" searchPlaceholder="Search GRN, PO or supplier" rows={rows} columns={[
        { key: 'grn_no', header: 'GRN' }, { key: 'received', header: 'Received', kind: 'date' }, { key: 'po', header: 'PO' },
        { key: 'supplier', header: 'Supplier' }, { key: 'units', header: 'Units', kind: 'number' }, { key: 'notes', header: 'Notes' },
      ]} />
    </div>
  )
}
