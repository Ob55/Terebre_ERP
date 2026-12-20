import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Challenges' }

export default async function ChallengesPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: challenges } = await supabase
    .from('challenges')
    .select('id, name, points_reward, start_date, end_date, goal_type, goal_value, active')
    .order('start_date', { ascending: false })

  const rows: Row[] = (challenges ?? []).map((c) => ({
    id: c.id, _href: `/challenges/${c.id}`,
    name: c.name, points: c.points_reward,
    goal: `${c.goal_type?.replace(/_/g, ' ')} (${c.goal_value})`,
    start: c.start_date, end: c.end_date,
    status: c.active ? 'active' : 'ended',
  }))

  return (
    <div>
      <PageHeader title="Challenges" description="Wellness challenges with points rewards.">
        {me.role !== 'viewer' && <Link href="/challenges/new" className={buttonVariants()}><Plus /> New challenge</Link>}
      </PageHeader>
      <DataTable filename="challenges" searchPlaceholder="Search challenge name" rows={rows} columns={[
        { key: 'name', header: 'Challenge' },
        { key: 'goal', header: 'Goal' },
        { key: 'points', header: 'Points' },
        { key: 'start', header: 'Start', kind: 'date' },
        { key: 'end', header: 'End', kind: 'date' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
