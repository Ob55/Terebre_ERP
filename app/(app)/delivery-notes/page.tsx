import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'

export default async function DeliveryNotesPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('delivery_notes')
    .select('id, dn_no, delivery_date, status, customers(full_name, customer_no), sales_orders(so_no)')
    .order('created_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((d) => {
    const c = d.customers as unknown as { full_name: string; customer_no: string }
    const so = d.sales_orders as unknown as { so_no: string }
    return {
      id: d.id, _href: `/delivery-notes/${d.id}`, dn_no: d.dn_no, date: d.delivery_date,
      customer: `${c.full_name} (${c.customer_no})`, so_no: so.so_no, status: d.status,
    }
  })
  return (
    <div>
      <PageHeader title="Delivery notes" description="Track dispatches and goods receipt." />
      <DataTable filename="delivery-notes" searchPlaceholder="Search DN, customer or order" rows={rows} columns={[
        { key: 'dn_no', header: 'Delivery note' }, { key: 'date', header: 'Date', kind: 'date' },
        { key: 'customer', header: 'Customer' }, { key: 'so_no', header: 'Sales order' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
