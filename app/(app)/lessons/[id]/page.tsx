import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { LessonForm } from './lesson-form'

export default async function LessonPathPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await requireRole('admin', 'lead', 'viewer')
  const canEdit = me.role !== 'viewer'
  const supabase = await createClient()

  const [{ data: path }, { data: lessons }] = await Promise.all([
    supabase.from('lesson_paths').select('id, name, description, duration_days, lessons_count, active').eq('id', id).single(),
    supabase.from('lessons').select('id, title, content, day_number').eq('path_id', id).order('day_number'),
  ])

  if (!path) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/lessons" className="grid size-9 place-items-center rounded-xl bg-background neu-raised-sm hover:text-foreground active:neu-pressed"><ArrowLeft className="size-4" /></Link>
        <PageHeader title={path.name} description={`${path.duration_days}-day path · ${path.lessons_count} lessons`} />
        <StatusBadge status={path.active ? 'active' : 'inactive'} />
      </div>

      {path.description && <p className="text-sm text-muted-foreground">{path.description}</p>}

      <section className={card}>
        <h2 className="text-base font-semibold mb-3">Lessons</h2>
        {(lessons ?? []).length > 0 ? (
          <ul className="divide-y text-sm">
            {(lessons ?? []).map((l) => (
              <li key={l.id} className="py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Day {l.day_number}: {l.title}</p>
                    <p className="text-muted-foreground mt-1 line-clamp-2">{l.content}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No lessons yet.</p>}
        {canEdit && <LessonForm pathId={id} nextDay={(lessons ?? []).length + 1} />}
      </section>
    </div>
  )
}
