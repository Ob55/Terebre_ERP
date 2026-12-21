import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { displayPhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { cn } from '@/lib/utils'

const TABS = [
  ['all', 'All'], ['open', 'Open'], ['overdue', 'Overdue'], ['part_paid', 'Part paid'], ['paid', 'Paid'], ['void', 'Void'],
] as const

export default async function InvoicesPage(props: PageProps<'/invoices'>) {
  await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.some(([k]) => k === sp.status) ? String(sp.status) : 'open'
  const supabase = await createClient()
  let q = supabase.from('v_invoice_balance').select('id, invoice_no, customer_name, customer_no, phone, invoice_date, due_date, total, balance, days_overdue, status').order('invoice_date', { ascending: false }).limit(500)
  if (tab === 'open') q = q.in('status', ['unpaid', 'part_paid', 'overdue'])
  else if (tab !== 'all') q = q.eq('status', tab)
  const { data } = await q
  const rows: Row[] = (data ?? []).map((i) => ({
    id: i.id, _href: `/invoices/${i.id}`, invoice_no: i.invoice_no, customer: `${i.customer_name} (${i.customer_no})`,
    phone: displayPhone(i.phone), invoice_date: i.invoice_date, due_date: i.due_date, total: i.total, balance: i.balance,
    days: i.days_overdue || null, status: i.status,
  }))
  return (
    <div>
      <PageHeader title="Invoices" description="Raised from sales orders. Customers pay with the invoice number as the M-Pesa account number." />
      <nav className="mb-4 flex flex-wrap gap-1">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/invoices?status=${k}`}
                className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', tab === k ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
            {label}
          </Link>
        ))}
      </nav>
      <DataTable filename={`invoices-${tab}`} searchPlaceholder="Search invoice, customer or phone" rows={rows} columns={[
        { key: 'invoice_no', header: 'Invoice' }, { key: 'customer', header: 'Customer' }, { key: 'phone', header: 'Phone' },
        { key: 'invoice_date', header: 'Date', kind: 'date' }, { key: 'due_date', header: 'Due', kind: 'date' },
        { key: 'total', header: 'Total', kind: 'money' }, { key: 'balance', header: 'Balance', kind: 'money' },
        { key: 'days', header: 'Days late', kind: 'number' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
