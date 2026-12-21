import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { MeasurementForm } from './measurement-form'
import { CheckinForm } from './checkin-form'
import { CareNoteForm } from './care-note-form'
import { WellnessCard } from './wellness-card'
import { ActionPlanCard } from './action-plan-card'

export default async function HealthProfilePage({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params
  const me = await requireRole('admin', 'lead', 'viewer')
  const canEdit = me.role !== 'viewer'
  const supabase = await createClient()

  const [{ data: customer }, { data: profile }, { data: measurements }, { data: checkins }, { data: labResults }, { data: careNotes }, { data: adverseEvents }, { data: actionPlans }, { data: wellnessScores }] = await Promise.all([
    supabase.from('customers').select('id, full_name, phone').eq('id', customerId).single(),
    supabase.from('health_profiles').select('height_cm, weight_kg, bmi, blood_type, wellness_score, consent_health, conditions, allergies').eq('customer_id', customerId).maybeSingle(),
    supabase.from('health_measurements').select('id, measurement_type, value_numeric, value_text, unit, source, measured_at').eq('customer_id', customerId).order('measured_at', { ascending: false }).limit(20),
    supabase.from('health_checkins').select('id, checkin_date, mood, energy, sleep_hours, water_glasses, exercise_minutes').eq('customer_id', customerId).order('checkin_date', { ascending: false }).limit(14),
    supabase.from('lab_results').select('id, test_name, lab_name, tested_at, result_value, result_numeric, unit, status').eq('customer_id', customerId).order('tested_at', { ascending: false }).limit(10),
    supabase.from('care_notes').select('id, note_type, author_role, content, created_at, profiles(full_name)').eq('customer_id', customerId).order('created_at', { ascending: false }).limit(20),
    supabase.from('adverse_events').select('id, event_type, description, severity, refills_paused, resolved_at, created_at, products(name)').eq('customer_id', customerId).order('created_at', { ascending: false }),
    supabase.from('action_plans').select('id, title, goals, diet_guidance, exercise, review_date, status').eq('customer_id', customerId).order('created_at', { ascending: false }).limit(10),
    supabase.from('wellness_scores').select('id, score, assessed_at').eq('customer_id', customerId).order('assessed_at', { ascending: false }).limit(10),
  ])

  if (!customer) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/health" className="grid size-9 place-items-center rounded-lg border hover:bg-muted"><ArrowLeft className="size-4" /></Link>
        <PageHeader title={`${customer.full_name} — Health Profile`} description={customer.phone} />
      </div>

      {/* Profile summary */}
      {profile ? (
        <div className={card}>
          <h2 className="text-base font-semibold mb-3">Profile</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            {profile.height_cm && <div><span className="text-muted-foreground">Height</span><p className="font-medium">{profile.height_cm} cm</p></div>}
            {profile.weight_kg && <div><span className="text-muted-foreground">Weight</span><p className="font-medium">{profile.weight_kg} kg</p></div>}
            {profile.bmi && <div><span className="text-muted-foreground">BMI</span><p className="font-medium">{profile.bmi}</p></div>}
            {profile.blood_type && <div><span className="text-muted-foreground">Blood type</span><p className="font-medium">{profile.blood_type}</p></div>}
            <div><span className="text-muted-foreground">Wellness score</span><p className="font-medium">{profile.wellness_score ?? '-'}</p></div>
            <div><span className="text-muted-foreground">Health consent</span><p className="font-medium">{profile.consent_health ? 'Yes' : 'No'}</p></div>
          </div>
          {(profile.conditions as string[])?.length > 0 && (
            <div className="mt-3"><span className="text-sm text-muted-foreground">Conditions:</span><p className="text-sm">{(profile.conditions as string[]).join(', ')}</p></div>
          )}
          {(profile.allergies as string[])?.length > 0 && (
            <div className="mt-2"><span className="text-sm text-muted-foreground">Allergies:</span><p className="text-sm">{(profile.allergies as string[]).join(', ')}</p></div>
          )}
        </div>
      ) : (
        <div className={card}>
          <p className="text-sm text-muted-foreground">No health profile yet. Create one to start tracking.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <WellnessCard customerId={customerId} currentScore={profile?.wellness_score ?? null} canEdit={canEdit} />
        <ActionPlanCard customerId={customerId} plans={(actionPlans ?? []).map(p => ({
          id: p.id, title: p.title, goals: (p.goals ?? []) as string[],
          diet_guidance: p.diet_guidance, exercise: p.exercise,
          review_date: p.review_date, status: p.status,
        }))} canEdit={canEdit} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent measurements */}
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Recent Measurements</h2>
          {(measurements ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(measurements ?? []).map((m) => (
                <li key={m.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium capitalize">{String(m.measurement_type).replace(/_/g, ' ')}</p>
                    <p className="text-xs text-muted-foreground">{dateTime(m.measured_at)} &middot; {m.source}</p>
                  </div>
                  <p className="font-semibold tabular-nums">{m.value_numeric ?? m.value_text} {m.unit}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No measurements recorded.</p>}
          {canEdit && <MeasurementForm customerId={customerId} />}
        </section>

        {/* Check-ins */}
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Daily Check-ins</h2>
          {(checkins ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(checkins ?? []).map((c) => (
                <li key={c.id} className="py-2">
                  <p className="font-medium">{date(c.checkin_date)}</p>
                  <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                    {c.mood && <span>Mood: {c.mood}/5</span>}
                    {c.energy && <span>Energy: {c.energy}/5</span>}
                    {c.sleep_hours && <span>Sleep: {c.sleep_hours}h</span>}
                    {c.water_glasses && <span>Water: {c.water_glasses} glasses</span>}
                    {c.exercise_minutes && <span>Exercise: {c.exercise_minutes} min</span>}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No check-ins yet.</p>}
          {canEdit && <CheckinForm customerId={customerId} />}
        </section>

        {/* Lab results */}
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Lab Results</h2>
          {(labResults ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(labResults ?? []).map((l) => (
                <li key={l.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">{l.test_name}</p>
                    <p className="text-xs text-muted-foreground">{l.lab_name} &middot; {date(l.tested_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{l.result_value ?? l.result_numeric} {l.unit}</p>
                    <StatusBadge status={l.status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No lab results.</p>}
        </section>

        {/* Care notes */}
        <section className={card}>
          <h2 className="text-base font-semibold mb-3">Care Notes</h2>
          {(careNotes ?? []).length > 0 ? (
            <ul className="divide-y text-sm">
              {(careNotes ?? []).map((n) => {
                const author = (n.profiles as unknown as { full_name: string } | null)?.full_name
                return (
                  <li key={n.id} className="py-2">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusBadge status={n.note_type} />
                      <span className="text-xs text-muted-foreground capitalize">{String(n.author_role).replace(/_/g, ' ')}</span>
                      {author && <span className="text-xs text-muted-foreground">&middot; {author}</span>}
                    </div>
                    <p>{n.content}</p>
                    <p className="text-xs text-muted-foreground mt-1">{dateTime(n.created_at)}</p>
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No care notes.</p>}
          {canEdit && <CareNoteForm customerId={customerId} />}
        </section>

        {/* Adverse events */}
        {(adverseEvents ?? []).length > 0 && (
          <section className={card}>
            <h2 className="text-base font-semibold mb-3 text-red-600">Adverse Events</h2>
            <ul className="divide-y text-sm">
              {(adverseEvents ?? []).map((e) => {
                const product = (e.products as unknown as { name: string } | null)?.name
                return (
                  <li key={e.id} className="py-2">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusBadge status={e.severity} />
                      {product && <span className="text-xs text-muted-foreground">{product}</span>}
                    </div>
                    <p>{e.description}</p>
                    {e.refills_paused && <p className="text-xs text-red-600 mt-1">Refills paused</p>}
                    <p className="text-xs text-muted-foreground mt-1">{dateTime(e.created_at)}</p>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
