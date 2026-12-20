import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Lesson Paths' }

export default async function LessonsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: paths } = await supabase
    .from('lesson_paths')
    .select('id, name, description, duration_days, lessons_count, active')
    .order('created_at', { ascending: false })

  const rows: Row[] = (paths ?? []).map((p) => ({
    id: p.id, _href: `/lessons/${p.id}`,
    name: p.name, description: p.description ?? '',
    duration: `${p.duration_days} days`, lessons: p.lessons_count,
    status: p.active ? 'active' : 'inactive',
  }))

  return (
    <div>
      <PageHeader title="Lesson Paths" description="90-day wellness coaching paths.">
        {me.role !== 'viewer' && <Link href="/lessons/new" className={buttonVariants()}><Plus /> New path</Link>}
      </PageHeader>
      <DataTable filename="lesson-paths" searchPlaceholder="Search path name" rows={rows} columns={[
        { key: 'name', header: 'Path Name' },
        { key: 'description', header: 'Description' },
        { key: 'duration', header: 'Duration' },
        { key: 'lessons', header: 'Lessons' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
