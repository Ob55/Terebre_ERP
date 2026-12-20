import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function RidersPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('riders')
    .select('id, full_name, phone, email, type, active')
    .order('full_name')
  const rows: Row[] = (data ?? []).map((r) => ({
    id: r.id, _href: `/riders/${r.id}`, name: r.full_name,
    phone: r.phone, email: r.email, type: r.type,
    status: r.active ? 'active' : 'inactive',
  }))
  return (
    <div>
      <PageHeader title="Riders" description="Delivery riders and couriers.">
        {me.role !== 'viewer' && <Link href="/riders/new" className={buttonVariants()}><Plus /> New rider</Link>}
      </PageHeader>
      <DataTable filename="riders" searchPlaceholder="Search rider" rows={rows} columns={[
        { key: 'name', header: 'Name' }, { key: 'phone', header: 'Phone' },
        { key: 'email', header: 'Email' }, { key: 'type', header: 'Type', kind: 'status' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
