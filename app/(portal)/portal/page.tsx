import Link from 'next/link'
import { Apple, ChevronRight, FlaskConical, HeartPulse, MessageSquare } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { age, date as formatDate, money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { GENDER_LABEL } from '@/lib/patient'
import { CallStatus } from './health/call-status'
import { Measures, PanelTitle, Pill, PortalHead, panel, primaryBtn, quietBtn, textLink } from '@/components/portal'
import { HealthReport } from '@/components/health-report'

export const metadata = { title: 'My Wellness Dashboard' }

export default async function PortalHome() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const cid = profile.customer_id!

  const { data: custCheck } = await db.from('customers').select('onboarded_at').eq('id', cid).single()
  if (custCheck && !custCheck.onboarded_at) redirect('/portal/onboarding')

  const [inv, qt, rcpt, dn, { data: me }, { data: condition }, { data: hp }, { data: recentOrders }] = await Promise.all([
    db.from('invoices').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('quotations').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('receipts').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('delivery_notes').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('customers').select('full_name, date_of_birth, gender, phone, location, email').eq('id', cid).single(),
    db.from('patient_conditions').select('conditions, feeling, medication, status, called_at').eq('customer_id', cid)
      .order('created_at', { ascending: false }).limit(1).maybeSingle(),
    db.from('health_profiles').select('weight_kg, weight_target_kg, height_cm, bmi, conditions, family_history, wellness_goals').eq('customer_id', cid).maybeSingle(),
    db.from('invoices').select('id, invoice_no, total, status, invoice_date').eq('customer_id', cid).order('invoice_date', { ascending: false }).limit(3),
  ])

  const years = age(me?.date_of_birth)
  const firstName = profile.full_name?.split(' ')[0] ?? 'there'

  const greeting = (() => {
    const h = new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Nairobi' })
    const hr = Number(h)
    if (hr < 12) return 'Good morning'
    if (hr < 17) return 'Good afternoon'
    return 'Good evening'
  })()

  const conditions = (hp?.conditions as string[] | null)?.length || condition?.conditions.length || 0
  const num = (v: unknown) => (v === null || v === undefined ? null : String(Number(v)))

  return (
    <div className="space-y-6">
      <PortalHead title={`${greeting}, ${firstName}`}
        actions={<><Link href="/portal/shop" className={primaryBtn}>Order products</Link><Link href="/portal/book" className={quietBtn}>Book a 1:1</Link></>}>
        Quantum Wellness, from nature to soul.
      </PortalHead>

      <Measures items={[
        { label: 'Height', value: num(hp?.height_cm), unit: 'cm', addHref: '/portal/account' },
        { label: 'Weight', value: num(hp?.weight_kg), unit: 'kg', note: hp?.weight_target_kg ? `Target ${Number(hp.weight_target_kg)} kg` : undefined, addHref: '/portal/account' },
        { label: 'BMI', value: num(hp?.bmi), addHref: '/portal/account' },
        { label: 'Conditions tracked', value: String(conditions) },
      ]} />

      <div className="grid items-start gap-6 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <section className={panel}>
          <PanelTitle action={<Link href="/portal/health" className={textLink}>{condition ? 'View all' : 'Tell the doctor'}</Link>}>Latest health update</PanelTitle>
          {condition ? (
            <>
              <div className="mb-5"><CallStatus status={condition.status} calledAt={condition.called_at} /></div>
              <HealthReport report={condition} clamp />
            </>
          ) : <p className="text-base text-muted-foreground">You have not told the doctor about a condition yet.</p>}
          {hp?.wellness_goals && (
            <div className="mt-6 border-t pt-5">
              <h3 className="font-semibold">Your wellness goals</h3>
              <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">{hp.wellness_goals}</p>
            </div>
          )}
        </section>

        <section className={panel}>
          <PanelTitle action={recentOrders?.length ? <Link href="/portal/invoices" className={textLink}>View all</Link> : undefined}>Recent orders</PanelTitle>
          {recentOrders?.length ? (
            <ul className="-my-4 divide-y">
              {recentOrders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-4 py-4">
                  <div><p className="text-base font-semibold">{o.invoice_no}</p><p className="text-sm text-muted-foreground">{formatDate(o.invoice_date)}</p></div>
                  <div className="flex items-center gap-4">
                    <p className="text-base font-semibold tabular-nums">{money(o.total)}</p>
                    <Pill tone={o.status === 'paid' ? 'good' : o.status === 'overdue' ? 'bad' : 'wait'}>{o.status.replace('_', ' ')}</Pill>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-base text-muted-foreground">No orders yet. <Link href="/portal/shop" className={textLink}>Visit the shop</Link></p>}
        </section>

        <section className={`${panel} lg:col-span-2 2xl:col-span-1`}>
          <PanelTitle action={<Link href="/portal/account" className={textLink}>Edit</Link>}>{me?.full_name ?? 'Your details'}</PanelTitle>
          <dl className="grid gap-4 text-base sm:grid-cols-3 2xl:grid-cols-1">
            <div><dt className="text-sm text-muted-foreground">About you</dt><dd className="font-medium">{[years !== null && `${years} yrs`, me?.gender && GENDER_LABEL[me.gender], me?.location].filter(Boolean).join(', ') || 'Not filled in'}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Phone</dt><dd className="font-medium">{displayPhone(me?.phone)}</dd></div>
            {me?.email && <div><dt className="text-sm text-muted-foreground">Email</dt><dd className="break-words font-medium">{me.email}</dd></div>}
          </dl>
        </section>
      </div>

      <nav aria-label="Shortcuts" className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 xl:grid-cols-4">
        {[
          { href: '/portal/health', label: 'Update my health', sub: 'Tell the doctor how you feel', icon: HeartPulse },
          { href: '/portal/diet', label: 'My diet plan', sub: 'Meals from your consultant', icon: Apple },
          { href: '/portal/formula', label: 'Custom formula', sub: 'A blend made for you', icon: FlaskConical },
          { href: '/portal/contact', label: 'Share feedback', sub: 'We read every message', icon: MessageSquare },
        ].map(({ href, label, sub, icon: Icon }) => (
          <Link key={href} href={href} className="group flex items-center gap-4 bg-card p-5 transition-colors hover:bg-accent md:p-6">
            <Icon className="size-6 shrink-0 text-[#4A8C2A]" />
            <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{label}</span><span className="block text-sm text-muted-foreground">{sub}</span></span>
            <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
          </Link>
        ))}
      </nav>

      <nav aria-label="Documents" className="flex flex-wrap gap-x-10 gap-y-2 border-t pt-5 text-base">
        {[
          { href: '/portal/invoices', label: 'Invoices', count: inv.count ?? 0 }, { href: '/portal/receipts', label: 'Receipts', count: rcpt.count ?? 0 },
          { href: '/portal/quotations', label: 'Quotations', count: qt.count ?? 0 }, { href: '/portal/deliveries', label: 'Deliveries', count: dn.count ?? 0 },
        ].map((d) => <Link key={d.href} href={d.href} className="inline-flex min-h-11 items-center gap-2 hover:underline"><strong className="font-semibold tabular-nums">{d.count}</strong> {d.label}</Link>)}
      </nav>
    </div>
  )
}
