import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { RecordList, type RecordRow } from '@/components/record-list'
import { StatBar, TabNav } from '@/components/record'
import { statusLabel } from '@/components/status-badge'
import { buttonVariants } from '@/components/ui/button'
import type { Column } from '@/components/data-table'
import { dayLabel, money, todayNairobi } from '@/lib/format'
import { allRows } from '@/lib/paging'
import { displayPhone } from '@/lib/phone'

type Order = {
  id: string; so_no: string; txn_date: string; status: string; source: string
  customers: { full_name: string; customer_no: string; phone: string }; invoices: { invoice_no: string; total: number; status: string }[]
}
const LIMIT = 2000   // the newest orders in the list; search and CSV cover these
const COLUMNS: Column[] = [
  { key: 'so_no', header: 'Order' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'customer', header: 'Customer' }, { key: 'phone', header: 'Phone' },
  { key: 'invoice', header: 'Invoice' }, { key: 'total', header: 'Total', kind: 'money' },
  { key: 'payment', header: 'Payment', kind: 'status' }, { key: 'status', header: 'Delivery', kind: 'status' }, { key: 'source', header: 'From', kind: 'status' },
]
const TO_DELIVER = ['open', 'part_delivered']
const plural = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`

export default async function SalesOrdersPage(props: PageProps<'/sales-orders'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'deliver' || sp.tab === 'website' || sp.tab === 'cancelled' ? sp.tab : 'all'
  const supabase = await createClient()
  const orders = await allRows((from, to) => supabase.from('sales_orders')
    .select('id, so_no, txn_date, status, source, customers(full_name, customer_no, phone), invoices(invoice_no, total, status)')
    .order('txn_date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(from, to) as unknown as PromiseLike<{ data: Order[] | null; error: { message: string } | null }>, LIMIT)

  const today = todayNairobi(), live = orders.filter((o) => o.status !== 'cancelled'), worth = (list: Order[]) => money(list.reduce((s, o) => s + Number(o.invoices[0]?.total ?? 0), 0))
  const now = live.filter((o) => o.txn_date === today), month = live.filter((o) => o.txn_date.slice(0, 7) === today.slice(0, 7))
  const deliver = live.filter((o) => TO_DELIVER.includes(o.status)), unpaid = live.filter((o) => ['unpaid', 'part_paid', 'overdue'].includes(o.invoices[0]?.status))
  const shown = tab === 'deliver' ? deliver : tab === 'website' ? orders.filter((o) => o.source === 'web') : tab === 'cancelled' ? orders.filter((o) => o.status === 'cancelled') : orders
  const rows: RecordRow[] = shown.map((o) => {
    const c = o.customers, inv = o.invoices[0], phone = displayPhone(c.phone)
    return {
      id: o.id, href: `/sales-orders/${o.id}`, day: dayLabel(o.txn_date), title: c.full_name, titleNote: [phone, c.customer_no].filter(Boolean).join(', '),
      code: o.so_no, codeNote: o.source === 'web' ? 'From the website' : 'Entered by staff',
      about: inv?.invoice_no ?? 'No invoice', aboutNote: inv && statusLabel(inv.status), status: o.status,
      amount: inv ? money(inv.total) : '', struck: o.status === 'cancelled',
      data: { so_no: o.so_no, date: o.txn_date, customer: `${c.full_name} (${c.customer_no})`, phone, invoice: inv?.invoice_no ?? '', total: inv?.total ?? null, payment: inv?.status ?? '', status: o.status, source: o.source === 'web' ? 'website' : '' },
    }
  })
  return (
    <div>
      <AutoRefresh />
      <PageHeader title="Sales orders" description="Every order issues its invoice the moment it is saved.">
        {me.role !== 'viewer' && <Link href="/sales-orders/new" className={buttonVariants()}><Plus /> New order</Link>}
      </PageHeader>
      <StatBar items={[
        { label: 'Ordered today', value: worth(now), note: plural(now.length) },
        { label: 'This month', value: worth(month), note: plural(month.length) },
        { label: 'Waiting for delivery', value: deliver.length, note: deliver.length ? `Worth ${worth(deliver)}` : 'Everything is delivered' },
        { label: 'Not fully paid', value: unpaid.length, note: unpaid.length ? `Worth ${worth(unpaid)}` : 'Every order is paid' },
      ]} />
      <TabNav label="Order lists" current={tab} tabs={[
        { key: 'all', label: 'All', href: '/sales-orders' }, { key: 'deliver', label: 'To deliver', href: '/sales-orders?tab=deliver', count: deliver.length },
        { key: 'website', label: 'From the website', href: '/sales-orders?tab=website' }, { key: 'cancelled', label: 'Cancelled', href: '/sales-orders?tab=cancelled' },
      ]} />
      <RecordList key={tab} rows={rows} limit={LIMIT} columns={COLUMNS} heads={['Customer', 'Order', 'Invoice', 'Delivery', 'Total']} noun={['order', 'orders']}
        filename={tab === 'all' ? 'sales-orders' : `sales-orders-${tab}`} searchPlaceholder="Search order, customer, phone or invoice"
        empty={tab === 'deliver' ? 'Nothing is waiting for delivery.' : tab === 'website' ? 'No website orders yet.' : tab === 'cancelled' ? 'No cancelled orders.' : 'No orders yet.'} />
    </div>
  )
}
