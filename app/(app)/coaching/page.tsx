import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata = { title: 'Coach Messaging' }

export default async function CoachingPage() {
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()

  const [{ data: customers }, { data: stalled }] = await Promise.all([
    supabase.from('customers')
      .select('id, full_name, phone, memberships!inner(status)')
      .eq('memberships.status', 'active')
      .order('full_name'),
    supabase.from('lesson_progress')
      .select('customer_id, customers(full_name), max_completed:completed_at')
      .order('completed_at', { ascending: true })
      .limit(20),
  ])

  const rows: Row[] = (customers ?? []).map((c) => ({
    id: c.id,
    _href: `/coaching/${c.id}`,
    name: c.full_name,
    phone: c.phone ?? '-',
  }))

  return (
    <div className="space-y-4">
      <PageHeader title="Coach Messaging" description="Message members, track engagement and flag stalled learners." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Active members</p>
            <p className="text-2xl font-semibold tabular-nums">{customers?.length ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Members needing follow-up</p>
            <p className="text-2xl font-semibold tabular-nums">{stalled?.length ?? 0}</p>
          </CardContent>
        </Card>
      </div>
      <DataTable
        filename="coaching-members"
        searchPlaceholder="Search member"
        rows={rows}
        columns={[
          { key: 'name', header: 'Member' },
          { key: 'phone', header: 'Phone' },
        ]}
      />
    </div>
  )
}
