import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'
import { TabNav } from '@/components/record'

const TABS = [
  { key: 'open', label: 'Open', statuses: ['draft', 'submitted', 'accepted', 'in_production', 'ready'] },
  { key: 'received', label: 'Received', statuses: ['received'] },
  { key: 'all', label: 'All', statuses: null },
] as const

export default async function PurchaseOrdersPage(props: PageProps<'/purchase-orders'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0]
  const supabase = await createClient()
  let q = supabase.from('purchase_orders').select('id, po_no, txn_date, required_date, status, total, suppliers(name)').order('created_at', { ascending: false }).limit(1000)
  if (tab.statuses) q = q.in('status', tab.statuses as unknown as string[])
  const { data } = await q
  const rows: Row[] = (data ?? []).map((p) => ({
    id: p.id, _href: `/purchase-orders/${p.id}`, po_no: p.po_no, supplier: (p.suppliers as unknown as { name: string } | null)?.name ?? '',
    date: p.txn_date, required: p.required_date, total: p.total, status: p.status,
  }))
  return (
    <div>
      <PageHeader title="Purchase orders" description="Orders to Githae and other suppliers. Custom mixes from sales orders land here as drafts.">
        {me.role !== 'viewer' && <Link href="/purchase-orders/new" className={buttonVariants()}><Plus /> New PO</Link>}
      </PageHeader>
      <TabNav label="Purchase order lists" current={tab.key} tabs={TABS.map((t) => ({ key: t.key, label: t.label, href: `/purchase-orders?tab=${t.key}` }))} />
      <DataTable filename={`purchase-orders-${tab.key}`} searchPlaceholder="Search PO or supplier" rows={rows} columns={[
        { key: 'po_no', header: 'PO' }, { key: 'supplier', header: 'Supplier' }, { key: 'date', header: 'Date', kind: 'date' },
        { key: 'required', header: 'Required by', kind: 'date' }, { key: 'total', header: 'Total', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
