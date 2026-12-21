import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const TABS = [
  ['all', 'All'], ['requested', 'Requested'], ['approved', 'Approved'], ['disbursed', 'Disbursed'], ['accounted', 'Accounted'],
] as const

export const metadata = { title: 'Advances' }

export default async function AdvancesPage(props: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.some(([k]) => k === sp.status) ? String(sp.status) : 'all'
  const supabase = await createClient()
  let q = supabase.from('advances').select('id, advance_no, amount, purpose, status, accounting_deadline, created_at, profiles!advances_staff_id_fkey(full_name)').order('created_at', { ascending: false }).limit(500)
  if (tab !== 'all') q = q.eq('status', tab)
  const { data } = await q
  const rows: Row[] = (data ?? []).map((a) => ({
    id: a.id, _href: `/advances/${a.id}`, advance_no: a.advance_no,
    staff: (a.profiles as unknown as { full_name: string } | null)?.full_name ?? '',
    amount: a.amount, purpose: a.purpose, deadline: a.accounting_deadline, status: a.status,
  }))
  const canWrite = me.role !== 'viewer'
  return (
    <div>
      <PageHeader title="Advances" description="Cash advances to staff with accounting deadlines.">
        {canWrite && <Link href="/advances/new" className={buttonVariants()}><Plus className="size-4" /> Request advance</Link>}
      </PageHeader>
      <nav className="mb-4 flex flex-wrap gap-1">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/advances?status=${k}`}
                className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', tab === k ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
            {label}
          </Link>
        ))}
      </nav>
      <DataTable filename={`advances-${tab}`} searchPlaceholder="Search advance or staff" rows={rows} columns={[
        { key: 'advance_no', header: 'No.' }, { key: 'staff', header: 'Staff' },
        { key: 'amount', header: 'Amount', kind: 'money' }, { key: 'purpose', header: 'Purpose' },
        { key: 'deadline', header: 'Deadline', kind: 'date' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
