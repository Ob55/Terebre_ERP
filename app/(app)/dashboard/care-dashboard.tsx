import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { Card, CardContent } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'

export async function CareDashboard() {
  const supabase = await createClient()

  const [{ count: totalProfiles }, { data: recentCheckins }, { data: adverseEvents }, { data: upcomingAppointments }, { data: actionPlans }, { count: waitingCalls }] = await Promise.all([
    supabase.from('health_profiles').select('id', { count: 'exact' }),
    supabase.from('health_checkins').select('id, checkin_date, customer_id, customers(full_name)')
      .order('checkin_date', { ascending: false }).limit(10),
    supabase.from('adverse_events').select('id, description, severity, customer_id, customers(full_name), created_at')
      .eq('resolved', false).order('created_at', { ascending: false }).limit(10),
    supabase.from('appointments').select('id, appointment_date, appointment_time, status, customers(full_name)')
      .gte('appointment_date', new Date().toISOString().slice(0, 10))
      .order('appointment_date').order('appointment_time').limit(10),
    supabase.from('action_plans').select('id, title, review_date, status, customer_id, customers(full_name)')
      .eq('status', 'active').lte('review_date', new Date().toISOString().slice(0, 10))
      .order('review_date').limit(10),
    supabase.from('patient_conditions').select('id', { count: 'exact', head: true }).eq('status', 'waiting'),
  ])

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Care Team Dashboard</h1>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Link href="/patient-conditions"><Card className="h-full transition-shadow hover:shadow-md"><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Patients waiting for a call</p>
          <p className={`text-2xl font-semibold tabular-nums ${waitingCalls ? 'text-red-600' : ''}`}>{waitingCalls ?? 0}</p>
        </CardContent></Card></Link>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Health profiles</p>
          <p className="text-2xl font-semibold tabular-nums">{totalProfiles ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Open adverse events</p>
          <p className={`text-2xl font-semibold tabular-nums ${(adverseEvents ?? []).length > 0 ? 'text-red-600' : ''}`}>{(adverseEvents ?? []).length}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Upcoming appointments</p>
          <p className="text-2xl font-semibold tabular-nums">{(upcomingAppointments ?? []).length}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Plans due for review</p>
          <p className={`text-2xl font-semibold tabular-nums ${(actionPlans ?? []).length > 0 ? 'text-amber-600' : ''}`}>{(actionPlans ?? []).length}</p>
        </CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {(adverseEvents ?? []).length > 0 && (
          <section className={card}>
            <h2 className="text-base font-semibold mb-3 text-red-600">Open Adverse Events</h2>
            <ul className="divide-y text-sm">
              {(adverseEvents ?? []).map(e => {
                const cust = e.customers as unknown as { full_name: string } | null
                return (
                  <li key={e.id} className="py-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={e.severity} />
                      <Link href={`/health/${e.customer_id}`} className="font-medium hover:underline">{cust?.full_name ?? 'Unknown'}</Link>
                    </div>
                    <p className="text-muted-foreground mt-0.5">{e.description}</p>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Upcoming Appointments</h2>
          {(upcomingAppointments ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(upcomingAppointments ?? []).map(a => {
                const cust = a.customers as unknown as { full_name: string } | null
                return (
                  <li key={a.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium">{cust?.full_name ?? 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{date(a.appointment_date)} at {a.appointment_time}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No upcoming appointments.</p>}
        </section>

        {(actionPlans ?? []).length > 0 && (
          <section className={card}>
            <h2 className="text-base font-semibold mb-3">Plans Due for Review</h2>
            <ul className="divide-y text-sm">
              {(actionPlans ?? []).map(p => {
                const cust = p.customers as unknown as { full_name: string } | null
                return (
                  <li key={p.id} className="py-2">
                    <Link href={`/health/${p.customer_id}`} className="font-medium hover:underline">{cust?.full_name ?? 'Unknown'}</Link>
                    <p className="text-muted-foreground">{p.title}</p>
                    <p className="text-xs text-muted-foreground">Due: {date(p.review_date)}</p>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Recent Check-ins</h2>
          {(recentCheckins ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(recentCheckins ?? []).map(c => {
                const cust = c.customers as unknown as { full_name: string } | null
                return (
                  <li key={c.id} className="flex items-center justify-between py-2">
                    <Link href={`/health/${c.customer_id}`} className="font-medium hover:underline">{cust?.full_name ?? 'Unknown'}</Link>
                    <span className="text-xs text-muted-foreground">{date(c.checkin_date)}</span>
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No recent check-ins.</p>}
        </section>
      </div>
    </div>
  )
}
