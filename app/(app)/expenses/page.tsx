import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const TABS = [
  ['all', 'All'], ['draft', 'Draft'], ['submitted', 'Submitted'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['paid', 'Paid'],
] as const

export const metadata = { title: 'Expenses' }

export default async function ExpensesPage(props: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.some(([k]) => k === sp.status) ? String(sp.status) : 'all'
  const supabase = await createClient()
  let q = supabase.from('expenses').select('id, expense_no, expense_date, amount, description, status, staff_id, profiles!expenses_staff_id_fkey(full_name), expense_categories(name)').order('expense_date', { ascending: false }).limit(500)
  if (tab !== 'all') q = q.eq('status', tab)
  const { data } = await q
  const rows: Row[] = (data ?? []).map((e) => ({
    id: e.id, _href: `/expenses/${e.id}`, expense_no: e.expense_no,
    staff: (e.profiles as unknown as { full_name: string } | null)?.full_name ?? '',
    category: (e.expense_categories as unknown as { name: string } | null)?.name ?? '',
    date: e.expense_date, amount: e.amount, description: e.description, status: e.status,
  }))
  const canWrite = me.role !== 'viewer'
  return (
    <div>
      <PageHeader title="Expenses" description="Staff expenses, claims and reimbursements.">
        {canWrite && <Link href="/expenses/new" className={buttonVariants()}><Plus className="size-4" /> New expense</Link>}
      </PageHeader>
      <nav className="mb-4 flex flex-wrap gap-1">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/expenses?status=${k}`}
                className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', tab === k ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
            {label}
          </Link>
        ))}
      </nav>
      <DataTable filename={`expenses-${tab}`} searchPlaceholder="Search expense, staff or category" rows={rows} columns={[
        { key: 'expense_no', header: 'No.' }, { key: 'staff', header: 'Staff' }, { key: 'category', header: 'Category' },
        { key: 'date', header: 'Date', kind: 'date' }, { key: 'amount', header: 'Amount', kind: 'money' },
        { key: 'description', header: 'Description' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
