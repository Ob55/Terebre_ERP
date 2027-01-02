import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'

export const metadata = { title: 'Batches' }

export default async function BatchesPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('batches')
    .select('id, batch_no, production_date, expiry_date, qty_received, qty_remaining, status, products(name)')
    .order('created_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((b) => {
    const p = b.products as unknown as { name: string }
    return {
      id: b.id, _href: `/batches/${b.id}`,
      batch_no: b.batch_no, product: p?.name ?? '',
      production_date: b.production_date, expiry_date: b.expiry_date,
      received: b.qty_received, remaining: b.qty_remaining,
      status: b.status,
    }
  })
  return (
    <div>
      <PageHeader title="Batches" description="Track production batches, expiry dates and remaining stock." />
      <DataTable filename="batches" searchPlaceholder="Search batch, product" rows={rows} columns={[
        { key: 'batch_no', header: 'Batch' }, { key: 'product', header: 'Product' },
        { key: 'production_date', header: 'Produced', kind: 'date' },
        { key: 'expiry_date', header: 'Expires', kind: 'date' },
        { key: 'received', header: 'Received' }, { key: 'remaining', header: 'Remaining' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
