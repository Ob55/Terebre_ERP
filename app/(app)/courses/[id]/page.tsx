import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { CourseForm } from '../course-form'
import { CourseLessonForm } from './course-lesson-form'

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await requireRole('admin', 'lead', 'viewer')
  const canEdit = me.role !== 'viewer'
  const supabase = await createClient()

  const [{ data: course }, { data: lessons }, { data: enrollments }] = await Promise.all([
    supabase.from('courses').select('id, title, description, price, duration_weeks, status, active').eq('id', id).single(),
    supabase.from('course_lessons').select('id, title, content, week_number, sort_order').eq('course_id', id).order('week_number').order('sort_order'),
    supabase.from('course_enrollments').select('*, customers(full_name)').eq('course_id', id).order('created_at', { ascending: false }),
  ])

  if (!course) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/courses" className="grid size-9 place-items-center rounded-xl bg-background neu-raised-sm hover:text-foreground active:neu-pressed"><ArrowLeft className="size-4" /></Link>
        <PageHeader title={course.title} description={`${money(course.price)} · ${course.duration_weeks} weeks`} />
        <StatusBadge status={course.status} />
      </div>

      <CourseForm course={course} canEdit={canEdit} />

      <section className={card}>
        <h2 className="text-base font-semibold mb-3">Lessons ({(lessons ?? []).length})</h2>
        {(lessons ?? []).length > 0 ? (
          <ul className="divide-y text-sm">
            {(lessons ?? []).map((l) => (
              <li key={l.id} className="py-3">
                <p className="font-medium">Week {l.week_number}: {l.title}</p>
                <p className="text-muted-foreground mt-1 line-clamp-2">{l.content}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No lessons yet.</p>}
        {canEdit && <CourseLessonForm courseId={id} nextWeek={(lessons ?? []).length + 1} />}
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold mb-3">Enrollments ({(enrollments ?? []).length})</h2>
        {(enrollments ?? []).length > 0 ? (
          <ul className="divide-y text-sm">
            {(enrollments ?? []).map((e) => {
              const cust = (e.customers as unknown as { full_name: string } | null)?.full_name
              return (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <span>{cust}</span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-muted-foreground">{e.progress_pct}%</span>
                    <StatusBadge status={e.status} />
                  </div>
                </li>
              )
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No enrollments yet.</p>}
      </section>
    </div>
  )
}
