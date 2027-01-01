import Link from 'next/link'
import { Apple, Calendar, ChevronRight, FlaskConical, HeartPulse, MessageSquare, Phone, CalendarCheck, ShoppingBag } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { FEE_SKU } from '@/lib/appointments'
import { redirect } from 'next/navigation'
import { age, date as formatDate, money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { GENDER_LABEL } from '@/lib/patient'
import { CallStatus } from './health/call-status'
import { PanelTitle, Pill, PortalHead, panel, primaryBtn, quietBtn, textLink } from '@/components/portal'
import { feet } from '@/lib/height'
import { HealthReport } from '@/components/health-report'
import { BmiGauge } from '@/components/bmi-gauge'

export const metadata = { title: 'My Wellness Dashboard' }

export default async function PortalHome() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const cid = profile.customer_id!

  const [{ data: me }, { data: condition }, { data: hp }, { data: recentOrders }] = await Promise.all([
    db.from('customers').select('full_name, date_of_birth, gender, phone, location, email, onboarded_at').eq('id', cid).single(),
    db.from('patient_conditions').select('conditions, feeling, medication, status, called_at').eq('customer_id', cid)
      .order('created_at', { ascending: false }).limit(1).maybeSingle(),
    db.from('health_profiles').select('weight_kg, weight_target_kg, height_cm, bmi, conditions, family_history, wellness_goals').eq('customer_id', cid).maybeSingle(),
    db.from('invoices').select('id, invoice_no, total, status, invoice_date').eq('customer_id', cid).order('invoice_date', { ascending: false }).limit(3),
  ])

  const { data: fee } = await createAdminClient().from('products').select('sell_price').eq('sku', FEE_SKU).eq('active', true).gt('sell_price', 0).maybeSingle()   // patients cannot read products
  if (me && !me.onboarded_at) redirect('/portal/onboarding')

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

  return (
    <div className="space-y-6">
      <PortalHead title={`${greeting}, ${firstName}`}
        actions={<><Link href="/portal/shop" className={primaryBtn}>Order products</Link><Link href="/portal/book" className={quietBtn}>Book a 1:1</Link></>}>
        Quantum Wellness, from nature to soul.
      </PortalHead>

      <dl className="overflow-hidden rounded-2xl bg-[#0E1F14] text-white">
        <div className="grid grid-cols-3 gap-px bg-white/[0.06]">
          <div className="bg-[#0E1F14] px-5 py-5 md:px-7 md:py-6">
            <dt className="text-xs font-medium uppercase tracking-wider text-white/50">Height</dt>
            <dd className="mt-2">
              {feet(hp?.height_cm) ? <span className="text-2xl font-bold tabular-nums md:text-4xl">{feet(hp?.height_cm)}</span>
                : <Link href="/portal/account" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Add</Link>}
            </dd>
          </div>
          <div className="bg-[#0E1F14] px-5 py-5 md:px-7 md:py-6">
            <dt className="text-xs font-medium uppercase tracking-wider text-white/50">Weight</dt>
            <dd className="mt-2">
              {hp?.weight_kg ? <>
                <span className="text-2xl font-bold tabular-nums md:text-4xl">{Number(hp.weight_kg)}<span className="ml-1 text-sm font-normal text-white/50">kg</span></span>
                {hp?.weight_target_kg && <p className="mt-1 text-xs text-white/50">Target {Number(hp.weight_target_kg)} kg</p>}
              </> : <Link href="/portal/account" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Add</Link>}
            </dd>
          </div>
          <div className="bg-[#0E1F14] px-5 py-5 md:px-7 md:py-6">
            <dt className="text-xs font-medium uppercase tracking-wider text-white/50">Conditions</dt>
            <dd className="mt-2"><span className="text-2xl font-bold tabular-nums md:text-4xl">{conditions}</span></dd>
          </div>
        </div>
        <div className="bg-[#0E1F14] px-5 py-4 md:px-7 md:py-5">
          <dt className="text-xs font-medium uppercase tracking-wider text-white/50">BMI</dt>
          <dd className="mt-2.5">
            {hp?.bmi ? <BmiGauge bmi={Number(hp.bmi)} />
              : <Link href="/portal/account" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Add height and weight to see your BMI</Link>}
          </dd>
        </div>
      </dl>

      {fee && <Link href="/portal/book?consultant=dr-githae" className="flex items-center gap-3 rounded-2xl border border-[#7ED957]/30 bg-[#7ED957]/5 px-5 py-4 transition-colors hover:bg-[#7ED957]/10 md:px-7">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#7ED957]/15"><Calendar className="size-5 text-[#3F7A22]" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">Schedule your appointment</span>
          <span className="block text-sm text-muted-foreground">Book a call or visit with Dr Githae to get your personalised wellness plan</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-base font-bold tabular-nums text-[#3F7A22]">{money(fee.sell_price)}</span>
          <span className="block text-[11px] text-muted-foreground">consultation fee</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>}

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

      {!condition && !recentOrders?.length && (
        <section className={`${panel} border-[#7ED957]/30 bg-[#7ED957]/5`}>
          <h2 className="text-lg font-semibold">What happens next</h2>
          <p className="mt-1 text-sm text-muted-foreground">Welcome to Terebra. Here is how your wellness journey starts.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#7ED957]/15 text-[#3F7A22]"><Phone className="size-5" /></span>
              <div><p className="text-sm font-semibold">We will call you</p><p className="text-xs text-muted-foreground">A member of our care team will contact you within 1 working day to discuss your health.</p></div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#7ED957]/15 text-[#3F7A22]"><CalendarCheck className="size-5" /></span>
              <div><p className="text-sm font-semibold">Book a consultation</p><p className="text-xs text-muted-foreground">Schedule a 1:1 with a herbalist or doctor to get your personalised wellness plan.</p></div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#7ED957]/15 text-[#3F7A22]"><ShoppingBag className="size-5" /></span>
              <div><p className="text-sm font-semibold">Browse the shop</p><p className="text-xs text-muted-foreground">See our herbal teas and supplements. Your practitioner will recommend what is right for you.</p></div>
            </div>
          </div>
        </section>
      )}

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
    </div>
  )
}
