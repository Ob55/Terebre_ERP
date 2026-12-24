import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

type Inv = { invoice_no: string; total: number; status: string }

export default async function SalesOrdersPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('sales_orders')
    .select('id, so_no, txn_date, status, source, delivered_at, customers(full_name, customer_no), invoices(invoice_no, total, status)')
    .order('created_at', { ascending: false }).limit(500)
  const rows: Row[] = (data ?? []).map((o) => {
    const c = o.customers as unknown as { full_name: string; customer_no: string }
    const inv = (o.invoices as unknown as Inv[])[0]
    return {
      id: o.id, _href: `/sales-orders/${o.id}`, so_no: o.so_no, date: o.txn_date, customer: `${c.full_name} (${c.customer_no})`,
      invoice: inv?.invoice_no ?? '', total: inv?.total ?? null, payment: inv?.status ?? '', status: o.status, source: o.source === 'web' ? 'website' : '',
    }
  })
  return (
    <div>
      <AutoRefresh />
      <PageHeader title="Sales orders" description="Every order issues its invoice the moment it is saved.">
        {me.role !== 'viewer' && <Link href="/sales-orders/new" className={buttonVariants()}><Plus /> New order</Link>}
      </PageHeader>
      <DataTable filename="sales-orders" searchPlaceholder="Search order, customer or invoice" rows={rows} columns={[
        { key: 'so_no', header: 'Order' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'customer', header: 'Customer' },
        { key: 'invoice', header: 'Invoice' }, { key: 'total', header: 'Total', kind: 'money' },
        { key: 'payment', header: 'Payment', kind: 'status' }, { key: 'status', header: 'Delivery', kind: 'status' },
        { key: 'source', header: 'From', kind: 'status' },
      ]} />
    </div>
  )
}
