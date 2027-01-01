import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { Empty, HelpPanel, Measures, PortalHead, Split, panel, primaryBtn } from '@/components/portal'
import { feet } from '@/lib/height'
import { createClient } from '@/lib/supabase/server'
import { Clock, Leaf, UtensilsCrossed } from 'lucide-react'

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

  const num = (v: unknown) => (v === null || v === undefined ? null : String(Number(v)))

  return (
    <div>
      <PortalHead title="My diet plan">Personalised nutrition guidance from your consultant.</PortalHead>
      <div className="space-y-6">
        <Measures items={[
          { label: 'Weight', value: num(hp?.weight_kg), unit: 'kg', addHref: '/portal/account' },
          { label: 'Target', value: num(hp?.weight_target_kg), unit: 'kg', addHref: '/portal/account' },
          { label: 'Height', value: feet(hp?.height_cm), addHref: '/portal/account' },
          { label: 'BMI', value: num(hp?.bmi), addHref: '/portal/account' },
        ]} />
        <Split>
          {plans?.length ? (
        <div className="space-y-6">
          {plans.map((plan) => (
            <section key={plan.id} className={panel}>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="size-5 text-[#4A8C2A]" />
                  <h2 className="text-xl font-semibold tracking-tight">{plan.title}</h2>
                </div>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="size-3" />
                  {new Date(plan.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  {plan.created_by_name && <span> by {plan.created_by_name}</span>}
                </div>
              </div>
              {plan.notes && <p className="mb-5 max-w-[70ch] text-base leading-relaxed">{plan.notes}</p>}
              {plan.meals && Array.isArray(plan.meals) && (
                <div className="grid gap-x-8 gap-y-6 border-t pt-5 sm:grid-cols-2 2xl:grid-cols-3">
                  {(plan.meals as { time: string; name: string; items: string[] }[]).map((meal, i) => (
                    <div key={i} className="min-w-0">
                      <p className="mb-1 text-sm font-medium text-muted-foreground">{meal.time}</p>
                      <p className="text-lg font-semibold">{meal.name}</p>
                      <ul className="mt-1.5 space-y-1 text-base text-muted-foreground">
                        {meal.items.map((item, j) => (
                          <li key={j} className="flex items-start gap-1.5">
                            <Leaf className="mt-1.5 size-3.5 shrink-0 text-[#4A8C2A]" />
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
            <Empty title="No diet plan yet" action={<Link href="/portal/book" className={primaryBtn}>Book a 1:1 appointment</Link>}>
              Your consultant will create a personalised diet plan for you after your appointment.
            </Empty>
          )}
          <aside className="space-y-6">
            <section className={panel}>
              <h2 className="text-xl font-semibold tracking-tight">Your wellness goals</h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{hp?.wellness_goals || 'You have not written any goals yet.'}</p>
            </section>
            <HelpPanel />
          </aside>
        </Split>
      </div>
    </div>
  )
}
