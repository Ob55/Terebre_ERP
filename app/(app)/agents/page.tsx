import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function AgentsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('agents')
    .select('id, full_name, phone, agent_code, territory, commission_rate, status')
    .order('full_name')
  const rows: Row[] = (data ?? []).map((a) => ({
    id: a.id, _href: `/agents/${a.id}`, name: a.full_name,
    code: a.agent_code, phone: a.phone, territory: a.territory ?? '',
    commission: `${a.commission_rate}%`, status: a.status,
  }))
  return (
    <div>
      <PageHeader title="Agents" description="Sales agents, their territories and commission rates.">
        {me.role !== 'viewer' && <Link href="/agents/new" className={buttonVariants()}><Plus /> New agent</Link>}
      </PageHeader>
      <DataTable filename="agents" searchPlaceholder="Search agent" rows={rows} columns={[
        { key: 'name', header: 'Name' }, { key: 'code', header: 'Code' },
        { key: 'phone', header: 'Phone' }, { key: 'territory', header: 'Territory' },
        { key: 'commission', header: 'Commission' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
