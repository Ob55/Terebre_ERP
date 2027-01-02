import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'
import { TabNav } from '@/components/record'

const TABS = [
  ['all', 'All'], ['requested', 'Requested'], ['approved', 'Approved'], ['disbursed', 'Disbursed'], ['accounted', 'Accounted'],
] as const

export const metadata = { title: 'Advances' }

export default async function AdvancesPage(props: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = TABS.some(([k]) => k === sp.status) ? String(sp.status) : 'all'
  const supabase = await createClient()
  let q = supabase.from('advances').select('id, advance_no, amount, purpose, status, accounting_deadline, created_at, profiles!advances_staff_id_fkey(full_name)').order('created_at', { ascending: false }).limit(1000)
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
      <TabNav label="Advance lists" current={tab} tabs={TABS.map(([key, label]) => ({ key, label, href: `/advances?status=${key}` }))} />
      <DataTable filename={`advances-${tab}`} searchPlaceholder="Search advance or staff" rows={rows} columns={[
        { key: 'advance_no', header: 'No.' }, { key: 'staff', header: 'Staff' },
        { key: 'amount', header: 'Amount', kind: 'money' }, { key: 'purpose', header: 'Purpose' },
        { key: 'deadline', header: 'Deadline', kind: 'date' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
