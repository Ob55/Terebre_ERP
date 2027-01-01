import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getFreshProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { getJourney } from '@/lib/journey'
import { doseText } from '@/lib/patient'
import { shopProducts } from '@/lib/shop/patient'
import { date } from '@/lib/format'
import { PRESCRIPTION_FIELDS, type Prescription } from '@/components/prescription-card'
import { ClinicFirst } from '@/components/journey'
import { Empty, HelpPanel, PortalHead, Split, panel, primaryBtn, textLink } from '@/components/portal'
import { PlanPay } from './plan-pay'

export const metadata = { title: 'My plan' }

export default async function PlanPage() {
  // Read from the database, not the login token: the admin client below skips the usual access rules.
  const me = await getFreshProfile()
  if (!me?.active || me.role !== 'customer' || !me.customer_id) redirect('/login')
  const db = createAdminClient(), cid = me.customer_id
  const [j, { data: rx }, products, { data: customer }, { data: diet }] = await Promise.all([
    getJourney(db, cid),
    db.from('prescriptions').select(PRESCRIPTION_FIELDS).eq('customer_id', cid).is('cancelled_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    shopProducts(db),
    db.from('customers').select('location').eq('id', cid).single(),
    db.from('diet_plans').select('id, title, created_at').eq('customer_id', cid).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const p = rx as Prescription | null
  if (!p) {
    return (
      <div>
        <PortalHead title="My plan" />
        {j.clinicFirst ? <ClinicFirst /> : (
          <Empty title={j.report ? 'Your plan is not ready yet' : 'You do not have a plan yet'} action={!j.report && <Link href="/portal/start" className={primaryBtn}>Start my plan</Link>}>
            {j.report ? 'After we talk, a practitioner writes your plan and it appears here with the price.' : 'Tell us your goal. We talk to you, then your plan appears here with the price.'}
          </Empty>
        )}
      </div>
    )
  }
  const items = [...p.prescription_items].sort((a, b) => a.position - b.position).map((i) => {
    const product = products.find((x) => x.id === i.product_id)
    return { id: i.product_id, name: i.product_name, dose: doseText(i.dose), days: i.days, instructions: i.instructions, price: product?.price ?? null, available: product?.available ?? 0, image: product?.image_url ?? null }
  })
  const unpaid = j.next === 'pay' && j.order?.web_key ? j.order : null, again = ['packing', 'on_the_way', 'arrived'].includes(j.next) || (!j.plan && !!p)

  return (
    <div>
      <PortalHead title="My plan">Approved by {p.doctor_name} on {date(p.created_at)}.</PortalHead>
      {j.clinicFirst && <div className="mb-6"><ClinicFirst /></div>}
      {p.note && <p className="mb-6 max-w-[70ch] whitespace-pre-wrap break-words text-lg leading-relaxed">{p.note}</p>}
      <PlanPay key={p.id} items={items} location={customer?.location ?? ''} blocked={j.clinicFirst} again={again} unpaid={unpaid && { href: `/portal/shop/${unpaid.web_key}`, no: unpaid.so_no, total: Number(j.invoice?.total ?? 0) }} />
      <Split className="mt-6">
        <section className={panel}>
          <h2 className="text-xl font-semibold tracking-tight">Your diet plan</h2>
          {diet ? <p className="mt-3 text-base"><Link href="/portal/diet" className={textLink}>{diet.title}</Link>, added {date(diet.created_at)}</p>
            : <p className="mt-3 max-w-[60ch] text-base text-muted-foreground">A nutritionist writes this for you within 3 days. It appears here and under Diet plan.</p>}
        </section>
        <HelpPanel />
      </Split>
    </div>
  )
}
