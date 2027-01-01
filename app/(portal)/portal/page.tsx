import Link from 'next/link'
import { Apple, Calendar, ChevronRight, FileText, FlaskConical, Heart, MessageSquare, Package, Receipt, Ruler, Scale, ScrollText, ShoppingBag, Target, TrendingUp } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { age } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { GENDER_LABEL } from '@/lib/patient'
import { CallStatus } from './health/call-status'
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
    db.from('health_profiles').select('weight_kg, weight_target_kg, height_cm, bmi, wellness_score, conditions, family_history, wellness_goals').eq('customer_id', cid).maybeSingle(),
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

  const card = 'rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm'

  return (
    <div className="space-y-6">
      {/* Greeting banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1F2937] to-[#374151] p-6 text-white">
        <p className="text-sm text-gray-300">{greeting}</p>
        <h1 className="mt-1 text-2xl font-bold">{firstName}</h1>
        <p className="mt-2 text-sm text-[#7ED957] font-medium italic">Quantum Wellness — from nature to soul</p>
      </div>

      {/* Wellness snapshot */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#7ED957]/15">
              <Ruler className="size-5 text-[#3F7A22]" />
            </span>
            <div>
              <p className="text-2xl font-bold">{hp?.height_cm ? `${hp.height_cm}` : '—'}<span className="text-sm font-normal text-muted-foreground"> cm</span></p>
              <p className="text-xs text-muted-foreground">Height</p>
            </div>
          </div>
        </div>

        <div className={card}>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-blue-50">
              <Scale className="size-5 text-blue-700" />
            </span>
            <div>
              <p className="text-2xl font-bold">{hp?.weight_kg ? `${hp.weight_kg}` : '—'}<span className="text-sm font-normal text-muted-foreground"> kg</span></p>
              <p className="text-xs text-muted-foreground">
                {hp?.weight_target_kg ? `Target: ${hp.weight_target_kg} kg` : 'Current weight'}
              </p>
            </div>
          </div>
        </div>

        <div className={card}>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-50">
              <TrendingUp className="size-5 text-amber-700" />
            </span>
            <div>
              <p className="text-2xl font-bold">{hp?.bmi ?? '—'}</p>
              <p className="text-xs text-muted-foreground">BMI</p>
            </div>
          </div>
        </div>

        <div className={card}>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-purple-50">
              <Heart className="size-5 text-purple-700" />
            </span>
            <div>
              <p className="text-2xl font-bold">{(hp?.conditions as string[])?.length ?? 0}</p>
              <p className="text-xs text-muted-foreground">Conditions tracked</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left column: wellness + condition */}
        <div className="space-y-5 lg:col-span-2">
          {/* Wellness goals */}
          {hp?.wellness_goals && (
            <section className={card}>
              <div className="mb-3 flex items-center gap-2">
                <Target className="size-4 text-[#3F7A22]" />
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Your wellness goals</h2>
              </div>
              <p className="text-sm leading-relaxed">{hp.wellness_goals}</p>
            </section>
          )}

          {/* Current condition */}
          <section className={card}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Latest health update</h2>
              <Link href="/portal/health" className="text-sm font-medium text-[#3F7A22] hover:underline underline-offset-4">
                {condition ? 'View all' : 'Tell the doctor'}
              </Link>
            </div>
            {condition ? (
              <>
                <HealthReport report={condition} clamp />
                <div className="mt-3"><CallStatus status={condition.status} calledAt={condition.called_at} /></div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">You have not told the doctor about a condition yet.</p>
            )}
          </section>

          {/* Recent orders */}
          {(recentOrders?.length ?? 0) > 0 && (
            <section className={card}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recent orders</h2>
                <Link href="/portal/invoices" className="text-sm font-medium text-[#3F7A22] hover:underline underline-offset-4">View all</Link>
              </div>
              <div className="divide-y">
                {recentOrders!.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium">{inv.invoice_no}</p>
                      <p className="text-xs text-muted-foreground">{new Date(inv.invoice_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">KES {Number(inv.total).toLocaleString()}</p>
                      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        inv.status === 'paid' ? 'bg-green-50 text-green-700' :
                        inv.status === 'overdue' ? 'bg-red-50 text-red-700' :
                        'bg-amber-50 text-amber-700'
                      }`}>{inv.status === 'unpaid' ? 'Unpaid' : inv.status === 'paid' ? 'Paid' : inv.status === 'part_paid' ? 'Part paid' : inv.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right column: profile + quick actions */}
        <div className="space-y-5">
          {/* Profile card */}
          <section className={card}>
            <div className="mb-4 flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-full bg-[#7ED957]/15 text-lg font-bold text-[#3F7A22]">
                {firstName.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold">{me?.full_name}</p>
                <p className="text-xs text-muted-foreground">{years !== null ? `${years} yrs` : ''}{me?.gender ? ` · ${GENDER_LABEL[me.gender]}` : ''}{me?.location ? ` · ${me.location}` : ''}</p>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span className="font-medium">{displayPhone(me?.phone)}</span></div>
              {me?.email && <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span className="font-medium text-right break-all">{me.email}</span></div>}
            </div>
            <Link href="/portal/account" className="mt-3 block text-sm font-medium text-[#3F7A22] hover:underline underline-offset-4">Edit profile</Link>
          </section>

          {/* Quick actions */}
          <section className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Quick actions</h2>
            {[
              { href: '/portal/shop', label: 'Order products', icon: ShoppingBag, color: 'bg-[#7ED957]/15 text-[#3F7A22]' },
              { href: '/portal/book', label: 'Book 1:1 appointment', icon: Calendar, color: 'bg-blue-50 text-blue-700' },
              { href: '/portal/diet', label: 'My diet plan', icon: Apple, color: 'bg-amber-50 text-amber-700' },
              { href: '/portal/formula', label: 'Request a custom formula', icon: FlaskConical, color: 'bg-purple-50 text-purple-700' },
              { href: '/portal/health', label: 'Update health report', icon: Heart, color: 'bg-rose-50 text-rose-700' },
              { href: '/portal/contact', label: 'Share feedback', icon: MessageSquare, color: 'bg-sky-50 text-sky-700' },
            ].map(({ href, label, icon: Icon, color }) => (
              <Link key={href} href={href}
                className="group flex items-center gap-3 rounded-xl border bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-md">
                <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${color}`}>
                  <Icon className="size-5" />
                </span>
                <p className="flex-1 text-sm font-medium">{label}</p>
                <ChevronRight className="size-4 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </section>

          {/* Document counts */}
          <section className={card}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Documents</h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { href: '/portal/invoices', label: 'Invoices', count: inv.count ?? 0, icon: FileText, color: 'text-blue-600' },
                { href: '/portal/quotations', label: 'Quotes', count: qt.count ?? 0, icon: ScrollText, color: 'text-amber-600' },
                { href: '/portal/receipts', label: 'Receipts', count: rcpt.count ?? 0, icon: Receipt, color: 'text-green-600' },
                { href: '/portal/deliveries', label: 'Deliveries', count: dn.count ?? 0, icon: Package, color: 'text-purple-600' },
              ].map(({ href, label, count, icon: Icon, color }) => (
                <Link key={href} href={href} className="flex items-center gap-2.5 rounded-lg p-2 text-sm hover:bg-muted/50">
                  <Icon className={`size-4 ${color}`} />
                  <span className="font-medium">{count}</span>
                  <span className="text-muted-foreground">{label}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
