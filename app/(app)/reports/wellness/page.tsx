import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'

export const metadata = { title: 'Wellness Reports' }

export default async function WellnessReportsPage() {
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()

  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10) // eslint-disable-line react-hooks/purity
  const [{ count: totalMembers }, { data: scores }, { data: conditions }, { data: checkins }] = await Promise.all([
    supabase.from('health_profiles').select('id', { count: 'exact' }),
    supabase.from('wellness_scores').select('score').order('assessed_at', { ascending: false }).limit(500),
    supabase.from('health_profiles').select('conditions'),
    supabase.from('health_checkins').select('mood, energy, sleep_hours')
      .gte('checkin_date', thirtyDaysAgo),
  ])

  const avgScore = (scores ?? []).length > 0
    ? Math.round((scores ?? []).reduce((s, r) => s + Number(r.score), 0) / (scores ?? []).length)
    : null

  const condMap = new Map<string, number>()
  for (const p of conditions ?? []) {
    for (const c of (p.conditions as string[]) ?? []) {
      condMap.set(c, (condMap.get(c) ?? 0) + 1)
    }
  }
  const topConditions = [...condMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)

  const avgMood = (checkins ?? []).length > 0
    ? (checkins ?? []).reduce((s, c) => s + Number(c.mood ?? 0), 0) / (checkins ?? []).filter(c => c.mood).length
    : null
  const avgSleep = (checkins ?? []).length > 0
    ? (checkins ?? []).reduce((s, c) => s + Number(c.sleep_hours ?? 0), 0) / (checkins ?? []).filter(c => c.sleep_hours).length
    : null

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Wellness Reports" description="Aggregated health data for employer wellness programmes. No individual data shown." />

      <div className="grid gap-3 sm:grid-cols-4">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Members enrolled</p>
          <p className="text-2xl font-semibold tabular-nums">{totalMembers ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Avg wellness score</p>
          <p className="text-2xl font-semibold tabular-nums">{avgScore ?? '-'}/100</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Avg mood (30d)</p>
          <p className="text-2xl font-semibold tabular-nums">{avgMood ? avgMood.toFixed(1) : '-'}/5</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Avg sleep (30d)</p>
          <p className="text-2xl font-semibold tabular-nums">{avgSleep ? `${avgSleep.toFixed(1)}h` : '-'}</p>
        </CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Score Distribution</h2>
          {(scores ?? []).length > 0 ? (
            <div className="space-y-2">
              {[
                { label: 'Excellent (80-100)', min: 80, max: 100, color: 'bg-green-500' },
                { label: 'Good (60-79)', min: 60, max: 79, color: 'bg-lime-500' },
                { label: 'Fair (40-59)', min: 40, max: 59, color: 'bg-amber-500' },
                { label: 'Needs attention (0-39)', min: 0, max: 39, color: 'bg-red-500' },
              ].map(band => {
                const count = (scores ?? []).filter(s => Number(s.score) >= band.min && Number(s.score) <= band.max).length
                const pct = Math.round(count / (scores ?? []).length * 100)
                return (
                  <div key={band.label} className="text-sm">
                    <div className="flex justify-between mb-0.5">
                      <span>{band.label}</span>
                      <span className="tabular-nums">{count} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div className={`h-full rounded-full ${band.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : <p className="text-sm text-muted-foreground">No wellness scores recorded yet.</p>}
        </section>

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Top Health Conditions</h2>
          {topConditions.length > 0 ? (
            <ul className="divide-y text-sm">
              {topConditions.map(([cond, count]) => (
                <li key={cond} className="flex items-center justify-between py-2">
                  <span className="capitalize">{cond.replace(/_/g, ' ')}</span>
                  <span className="tabular-nums text-muted-foreground">{count} members</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No conditions recorded.</p>}
        </section>
      </div>

      <p className="text-xs text-muted-foreground">This report shows aggregated data only. Individual member data is accessible only through their health profile with appropriate consent.</p>
    </div>
  )
}
