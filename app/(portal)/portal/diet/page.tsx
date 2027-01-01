import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { Apple, Clock, Leaf, UtensilsCrossed } from 'lucide-react'

export const metadata = { title: 'My Diet Plan' }

export default async function DietPage() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const cid = profile.customer_id!

  const [{ data: hp }, { data: plans }] = await Promise.all([
    db.from('health_profiles').select('weight_kg, weight_target_kg, height_cm, bmi, conditions, wellness_goals').eq('customer_id', cid).maybeSingle(),
    db.from('diet_plans').select('id, title, notes, meals, created_at, created_by_name').eq('customer_id', cid).order('created_at', { ascending: false }).limit(10),
  ])

  const hasPlan = plans && plans.length > 0
  const card = 'rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">My Diet Plan</h1>
        <p className="mt-1 text-sm text-muted-foreground">Personalised nutrition guidance from your consultant.</p>
      </div>

      {/* Body snapshot */}
      {hp && (
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Weight', value: hp.weight_kg ? `${hp.weight_kg} kg` : '\u2014' },
            { label: 'Target', value: hp.weight_target_kg ? `${hp.weight_target_kg} kg` : '\u2014' },
            { label: 'Height', value: hp.height_cm ? `${hp.height_cm} cm` : '\u2014' },
            { label: 'BMI', value: hp.bmi ?? '\u2014' },
          ].map(({ label, value }) => (
            <div key={label} className={card}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-lg font-bold">{value}</p>
            </div>
          ))}
        </div>
      )}

      {hasPlan ? (
        <div className="space-y-4">
          {plans!.map((plan) => (
            <section key={plan.id} className={card}>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="size-4 text-[#3F7A22]" />
                  <h2 className="font-semibold">{plan.title}</h2>
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3" />
                  {new Date(plan.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  {plan.created_by_name && <span> by {plan.created_by_name}</span>}
                </div>
              </div>
              {plan.notes && <p className="mb-4 text-sm leading-relaxed">{plan.notes}</p>}
              {plan.meals && Array.isArray(plan.meals) && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(plan.meals as { time: string; name: string; items: string[] }[]).map((meal, i) => (
                    <div key={i} className="rounded-xl border bg-muted/30 p-3.5">
                      <p className="mb-1 text-xs font-medium text-muted-foreground">{meal.time}</p>
                      <p className="text-sm font-semibold">{meal.name}</p>
                      <ul className="mt-1.5 space-y-0.5 text-sm text-muted-foreground">
                        {meal.items.map((item, j) => (
                          <li key={j} className="flex items-start gap-1.5">
                            <Leaf className="mt-0.5 size-3 shrink-0 text-[#7ED957]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : (
        <div className={card + ' text-center'}>
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-[#7ED957]/15">
            <Apple className="size-8 text-[#3F7A22]" />
          </div>
          <h2 className="text-lg font-semibold">No diet plan yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your consultant will create a personalised diet plan for you after your appointment. Book a 1:1 appointment to get started.
          </p>
        </div>
      )}

      {hp?.wellness_goals && (
        <section className={card}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Your wellness goals</h2>
          <p className="text-sm leading-relaxed">{hp.wellness_goals}</p>
        </section>
      )}
    </div>
  )
}
