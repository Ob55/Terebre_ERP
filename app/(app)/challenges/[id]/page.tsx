import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { ChallengeForm } from '../challenge-form'

export default async function ChallengeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()

  const [{ data: challenge }, { data: participants }] = await Promise.all([
    supabase.from('challenges').select('*').eq('id', id).single(),
    supabase.from('challenge_participation').select('*, customers(full_name)').eq('challenge_id', id).order('created_at', { ascending: false }),
  ])

  if (!challenge) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/challenges" className="grid size-9 place-items-center rounded-xl bg-background neu-raised-sm hover:text-foreground active:neu-pressed"><ArrowLeft className="size-4" /></Link>
        <PageHeader title={challenge.name} />
      </div>

      <ChallengeForm challenge={challenge} canEdit={me.role !== 'viewer'} />

      <section className={card}>
        <h2 className="text-base font-semibold mb-3">Participants ({(participants ?? []).length})</h2>
        {(participants ?? []).length > 0 ? (
          <ul className="divide-y text-sm">
            {(participants ?? []).map((p) => {
              const cust = (p.customers as unknown as { full_name: string } | null)?.full_name
              return (
                <li key={p.id} className="flex items-center justify-between py-2">
                  <span>{cust}</span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-muted-foreground">Progress: {p.progress}/{challenge.goal_value}</span>
                    {p.completed && <span className="text-xs font-medium text-green-700">Completed</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No participants yet.</p>}
      </section>
    </div>
  )
}
