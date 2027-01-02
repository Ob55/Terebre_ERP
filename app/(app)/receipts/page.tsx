import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'

export default async function ReceiptsPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('receipts')
    .select('id, receipt_no, receipt_date, total_received, method, transaction_ref, customers(full_name, customer_no)')
    .order('created_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((r) => {
    const c = r.customers as unknown as { full_name: string; customer_no: string }
    return {
      id: r.id, _href: `/receipts/${r.id}`, receipt_no: r.receipt_no, date: r.receipt_date,
      customer: `${c.full_name} (${c.customer_no})`, total: r.total_received,
      method: r.method ?? '', ref: r.transaction_ref ?? '',
    }
  })
  return (
    <div>
      <AutoRefresh />
      <PageHeader title="Receipts" description="Formal acknowledgement of payments received." />
      <DataTable filename="receipts" searchPlaceholder="Search receipt, customer or ref" rows={rows} columns={[
        { key: 'receipt_no', header: 'Receipt' }, { key: 'date', header: 'Date', kind: 'date' },
        { key: 'customer', header: 'Customer' }, { key: 'total', header: 'Amount', kind: 'money' },
        { key: 'method', header: 'Method' }, { key: 'ref', header: 'Ref' },
      ]} />
    </div>
  )
}
