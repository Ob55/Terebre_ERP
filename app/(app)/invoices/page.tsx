import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { displayPhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { RecordList, type RecordRow } from '@/components/record-list'
import { StatBar, TabNav } from '@/components/record'
import type { Column } from '@/components/data-table'
import { date, dayLabel, money, todayNairobi } from '@/lib/format'
import { allRows } from '@/lib/paging'

const TABS = [
  ['all', 'All'], ['open', 'Open'], ['overdue', 'Overdue'], ['part_paid', 'Part paid'], ['paid', 'Paid'], ['void', 'Void'],
] as const
const OPEN = ['unpaid', 'part_paid', 'overdue']
const LIMIT = 2000   // the newest invoices in the list; search and CSV cover these
const COLUMNS: Column[] = [
  { key: 'invoice_no', header: 'Invoice' }, { key: 'customer', header: 'Customer' }, { key: 'phone', header: 'Phone' },
  { key: 'invoice_date', header: 'Date', kind: 'date' }, { key: 'due_date', header: 'Due', kind: 'date' },
  { key: 'total', header: 'Total', kind: 'money' }, { key: 'balance', header: 'Balance', kind: 'money' },
  { key: 'days', header: 'Days late', kind: 'number' }, { key: 'status', header: 'Status', kind: 'status' },
]
const plural = (n: number) => `${n} ${n === 1 ? 'invoice' : 'invoices'}`

export default async function InvoicesPage(props: PageProps<'/invoices'>) {
  await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.some(([k]) => k === sp.status) ? String(sp.status) : 'open'
  const supabase = await createClient()
  const [list, open, month] = await Promise.all([
    allRows((from, to) => {
      let q = supabase.from('v_invoice_balance').select('id, invoice_no, customer_name, customer_no, phone, invoice_date, due_date, total, balance, days_overdue, status')
        .order('invoice_date', { ascending: false }).order('invoice_no', { ascending: false }).range(from, to)
      if (tab === 'open') q = q.in('status', OPEN)
      else if (tab !== 'all') q = q.eq('status', tab)
      return q
    }, LIMIT),
    allRows((from, to) => supabase.from('v_invoice_balance').select('balance, days_overdue, status').in('status', OPEN).order('id').range(from, to), Infinity),
    allRows((from, to) => supabase.from('v_invoice_balance').select('total, balance').neq('status', 'void').gte('invoice_date', `${todayNairobi().slice(0, 8)}01`).order('id').range(from, to), Infinity),
  ])
  const sum = (rows: { balance: number | null }[]) => rows.reduce((s, r) => s + Number(r.balance), 0)
  const late = open.filter((i) => Number(i.days_overdue) > 0), raised = month.reduce((s, r) => s + Number(r.total), 0), settled = raised - sum(month)
  const rows: RecordRow[] = list.map((i) => {
    const phone = displayPhone(i.phone), owed = Number(i.balance), days = Number(i.days_overdue)
    return {
      id: i.id, href: `/invoices/${i.id}`, day: dayLabel(i.invoice_date), title: i.customer_name, titleNote: [phone, i.customer_no].filter(Boolean).join(', '),
      code: i.invoice_no, codeNote: `Due ${date(i.due_date)}`, about: i.status === 'void' ? 'Void' : owed > 0 ? `${money(owed)} to pay` : 'Nothing left to pay',
      aboutNote: owed > 0 && days > 0 && i.status !== 'void' ? `${days} ${days === 1 ? 'day' : 'days'} late` : undefined, status: i.status, amount: money(i.total), struck: i.status === 'void',
      data: { invoice_no: i.invoice_no, customer: `${i.customer_name} (${i.customer_no})`, phone, invoice_date: i.invoice_date, due_date: i.due_date, total: i.total, balance: i.balance, days: days || null, status: i.status },
    }
  })
  return (
    <div>
      <PageHeader title="Invoices" description="Raised from sales orders. Customers pay with the invoice number as the M-Pesa account number." />
      <StatBar items={[
        { label: 'Still to be paid', value: money(sum(open)), note: plural(open.length) },
        { label: 'Overdue', value: money(sum(late)), note: late.length ? plural(late.length) : 'Nothing is late' },
        { label: 'Invoiced this month', value: money(raised), note: plural(month.length) },
        { label: 'Settled, of this month’s invoices', value: money(settled), note: raised > 0 ? `${Math.round((settled / raised) * 100)}% of what was invoiced` : 'No invoices yet this month' },
      ]} />
      <TabNav label="Invoice lists" current={tab} tabs={TABS.map(([key, label]) => ({ key, label, href: `/invoices?status=${key}`, count: key === 'overdue' ? open.filter((i) => i.status === 'overdue').length : 0 }))} />
      <RecordList key={tab} rows={rows} limit={LIMIT} columns={COLUMNS} heads={['Customer', 'Invoice', 'Still to pay', 'Status', 'Total']} noun={['invoice', 'invoices']}
        filename={`invoices-${tab}`} searchPlaceholder="Search invoice, customer or phone" empty="No invoices here." />
    </div>
  )
}
