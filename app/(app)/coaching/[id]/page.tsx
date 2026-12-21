import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CoachMessageForm } from './message-form'

export default async function CoachingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()

  const [{ data: customer }, { data: messages }, { data: progress }] = await Promise.all([
    supabase.from('customers').select('id, full_name, phone').eq('id', id).single(),
    supabase.from('coach_messages').select('id, body, direction, created_at').eq('customer_id', id).order('created_at', { ascending: true }),
    supabase.from('lesson_progress')
      .select('*, lessons(title, day_number)')
      .eq('customer_id', id)
      .order('completed_at', { ascending: false })
      .limit(10),
  ])

  if (!customer) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <PageHeader title={customer.full_name} back="/coaching" description={`Phone: ${customer.phone ?? 'Not set'}`} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Lesson progress</h2>
          {(progress ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(progress ?? []).map((p) => (
                <li key={p.id} className="py-2 flex items-center justify-between">
                  <span className="font-medium">
                    Day {(p.lessons as { day_number: number } | null)?.day_number}: {(p.lessons as { title: string } | null)?.title}
                  </span>
                  <span className="text-muted-foreground text-xs">{dateTime(p.completed_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No lessons completed yet.</p>}
        </section>

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Messages</h2>
          <div className="space-y-3 max-h-96 overflow-y-auto mb-4">
            {(messages ?? []).length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
            {(messages ?? []).map((m) => (
              <div key={m.id} className={`rounded-lg p-3 text-sm ${m.direction === 'outbound' ? 'bg-primary/10 ml-8' : 'bg-muted mr-8'}`}>
                <p>{m.body}</p>
                <p className="text-xs text-muted-foreground mt-1">{dateTime(m.created_at)}</p>
              </div>
            ))}
          </div>
          <CoachMessageForm customerId={id} />
        </section>
      </div>
    </div>
  )
}
