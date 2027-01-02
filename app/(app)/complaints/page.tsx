import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function ComplaintsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('complaints')
    .select('id, complaint_no, created_at, category, status, priority, customers(full_name)')
    .order('created_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((c) => {
    const cust = c.customers as unknown as { full_name: string }
    return {
      id: c.id, _href: `/complaints/${c.id}`, complaint_no: c.complaint_no,
      date: c.created_at, customer: cust?.full_name ?? '',
      category: c.category, priority: c.priority, status: c.status,
    }
  })
  return (
    <div>
      <PageHeader title="Complaints" description="Track and resolve customer complaints.">
        {me.role !== 'viewer' && <Link href="/complaints/new" className={buttonVariants()}><Plus /> Log complaint</Link>}
      </PageHeader>
      <DataTable filename="complaints" searchPlaceholder="Search complaint" rows={rows} columns={[
        { key: 'complaint_no', header: 'No.' }, { key: 'date', header: 'Date', kind: 'date' },
        { key: 'customer', header: 'Customer' }, { key: 'category', header: 'Category', kind: 'status' },
        { key: 'priority', header: 'Priority', kind: 'status' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
