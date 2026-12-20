import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Courses' }

export default async function CoursesPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: courses } = await supabase
    .from('courses')
    .select('id, title, price, duration_weeks, status, active')
    .order('created_at', { ascending: false })

  const rows: Row[] = (courses ?? []).map((c) => ({
    id: c.id, _href: `/courses/${c.id}`,
    title: c.title,
    price: Number(c.price),
    duration: `${c.duration_weeks} weeks`,
    status: c.status,
  }))

  return (
    <div>
      <PageHeader title="Courses" description="Wellness courses with enrolment tracking.">
        {me.role !== 'viewer' && <Link href="/courses/new" className={buttonVariants()}><Plus /> New course</Link>}
      </PageHeader>
      <DataTable filename="courses" searchPlaceholder="Search course title" rows={rows} columns={[
        { key: 'title', header: 'Course' },
        { key: 'price', header: 'Price', kind: 'money' },
        { key: 'duration', header: 'Duration' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
