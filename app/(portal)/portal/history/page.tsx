import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date as formatDate, dateTime, money, age } from '@/lib/format'
import { feet } from '@/lib/height'
import {
  FileText, HeartPulse, Calendar, Scale, Target, Pill, Activity, User,
  Phone, MapPin, Mail,
} from 'lucide-react'

export const metadata = { title: 'My History' }

type Event = {
  date: string
  icon: typeof FileText
  iconBg: string
  iconColor: string
  title: string
  subtitle?: string
  detail?: string
  badge?: { text: string; className: string }
}

type PrescriptionRow = {
  id: string
  created_at: string
  items: { product: { name: string } | null }[] | null
}

export default async function HistoryPage() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const cid = profile.customer_id!

  const [
    { data: customer },
    { data: invoices },
    { data: conditions },
    { data: hp },
    { data: prescriptions },
  ] = await Promise.all([
    db.from('customers').select('full_name, date_of_birth, gender, phone, location, email, created_at').eq('id', cid).single(),
    db.from('invoices').select('id, invoice_no, invoice_date, total, status').eq('customer_id', cid).order('invoice_date', { ascending: false }),
    db.from('patient_conditions').select('id, created_at, conditions, feeling, medication, status, called_at').eq('customer_id', cid).order('created_at', { ascending: false }),
    db.from('health_profiles').select('weight_kg, weight_target_kg, height_cm, bmi, wellness_goals, updated_at, created_at').eq('customer_id', cid).maybeSingle(),
    db.from('prescriptions').select('id, created_at, items:prescription_items(product:products(name))').eq('customer_id', cid).order('created_at', { ascending: false }),
  ])

  const events: Event[] = []

  if (customer?.created_at) {
    events.push({
      date: customer.created_at,
      icon: User,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      title: 'Account created',
      subtitle: `Welcome to Terebra Botanicals`,
    })
  }

  for (const inv of invoices ?? []) {
    events.push({
      date: inv.invoice_date,
      icon: FileText,
      iconBg: 'bg-[#e8f5e0]',
      iconColor: 'text-[#3F7A22]',
      title: `Invoice ${inv.invoice_no}`,
      detail: money(inv.total),
      badge: inv.status === 'paid'
        ? { text: 'Paid', className: 'bg-green-50 text-green-700' }
        : { text: 'Unpaid', className: 'bg-amber-50 text-amber-700' },
    })
  }

  for (const c of conditions ?? []) {
    const condList = Array.isArray(c.conditions)
      ? (c.conditions as string[]).join(', ')
      : typeof c.conditions === 'string' ? c.conditions : ''
    events.push({
      date: c.created_at,
      icon: HeartPulse,
      iconBg: 'bg-rose-50',
      iconColor: 'text-rose-600',
      title: 'Health update submitted',
      subtitle: condList || undefined,
      detail: c.feeling ? `"${(c.feeling as string).slice(0, 120)}${(c.feeling as string).length > 120 ? '...' : ''}"` : undefined,
      badge: c.status === 'called'
        ? { text: 'Called', className: 'bg-green-50 text-green-700' }
        : c.status === 'pending'
        ? { text: 'Pending', className: 'bg-amber-50 text-amber-700' }
        : undefined,
    })
  }

  if (hp) {
    const hpDate = hp.updated_at || hp.created_at
    if (hpDate) {
      const parts: string[] = []
      if (hp.weight_kg) parts.push(`Weight: ${hp.weight_kg} kg`)
      if (hp.height_cm) {
        parts.push(`Height: ${feet(hp.height_cm)}`)
      }
      if (hp.bmi) parts.push(`BMI: ${hp.bmi}`)
      if (hp.weight_target_kg) parts.push(`Target: ${hp.weight_target_kg} kg`)
      events.push({
        date: hpDate,
        icon: Scale,
        iconBg: 'bg-violet-50',
        iconColor: 'text-violet-600',
        title: 'Body metrics updated',
        subtitle: parts.join(' | '),
      })
    }
    if (hp.wellness_goals && hp.created_at) {
      events.push({
        date: hp.created_at,
        icon: Target,
        iconBg: 'bg-emerald-50',
        iconColor: 'text-emerald-600',
        title: 'Wellness goal set',
        subtitle: hp.wellness_goals as string,
      })
    }
  }

  for (const rx of (prescriptions as PrescriptionRow[] | null) ?? []) {
    const names = (rx.items ?? []).map((i) => i.product?.name).filter(Boolean).join(', ')
    events.push({
      date: rx.created_at,
      icon: Pill,
      iconBg: 'bg-orange-50',
      iconColor: 'text-orange-600',
      title: 'Prescription issued',
      subtitle: names || undefined,
    })
  }

  events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const card = 'rounded-xl border bg-white p-5 shadow-sm'

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">My History</h1>
      <p className="text-sm text-muted-foreground">Your complete record with Terebra Botanicals</p>

      {/* Patient summary card */}
      <div className={card}>
        <div className="flex items-center gap-4 border-b pb-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-[#7ED957]/15 text-lg font-bold text-[#3F7A22]">
            {(customer?.full_name ?? 'C').charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-lg font-semibold">{customer?.full_name}</p>
            <p className="text-sm text-muted-foreground">
              {[
                customer?.date_of_birth ? `${age(customer.date_of_birth)} yrs` : null,
                customer?.gender,
                customer?.location,
              ].filter(Boolean).join(' | ')}
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          {customer?.phone && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="size-4" />
              <span>{customer.phone}</span>
            </div>
          )}
          {customer?.email && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="size-4" />
              <span>{customer.email}</span>
            </div>
          )}
          {customer?.location && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="size-4" />
              <span>{customer.location}</span>
            </div>
          )}
        </div>

        {/* Summary stats */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-[#e8f5e0] p-3 text-center">
            <p className="text-lg font-bold text-[#3F7A22]">{invoices?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">Invoices</p>
          </div>
          <div className="rounded-lg bg-rose-50 p-3 text-center">
            <p className="text-lg font-bold text-rose-600">{conditions?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">Health updates</p>
          </div>
          <div className="rounded-lg bg-orange-50 p-3 text-center">
            <p className="text-lg font-bold text-orange-600">{prescriptions?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">Prescriptions</p>
          </div>
          <div className="rounded-lg bg-violet-50 p-3 text-center">
            <p className="text-lg font-bold text-violet-600">
              {hp?.weight_kg ? `${hp.weight_kg} kg` : '\u2014'}
            </p>
            <p className="text-xs text-muted-foreground">Current weight</p>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className={card}>
        <div className="flex items-center gap-2 border-b pb-3">
          <Activity className="size-5 text-[#3F7A22]" />
          <h2 className="text-base font-semibold">Activity timeline</h2>
          <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{events.length} events</span>
        </div>

        {events.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No activity recorded yet.</p>
        ) : (
          <div className="relative mt-4">
            {/* Timeline line */}
            <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

            <ul className="space-y-0">
              {events.map((ev, i) => (
                <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                  {/* Icon dot */}
                  <div className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full ${ev.iconBg}`}>
                    <ev.icon className={`size-4.5 ${ev.iconColor}`} />
                  </div>
                  {/* Content */}
                  <div className="min-w-0 flex-1 pt-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-sm font-medium">{ev.title}</p>
                      {ev.badge && (
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${ev.badge.className}`}>
                          {ev.badge.text}
                        </span>
                      )}
                      {ev.detail && <p className="text-sm font-semibold tabular-nums">{ev.detail}</p>}
                    </div>
                    {ev.subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{ev.subtitle}</p>}
                    <p className="mt-1 text-xs text-muted-foreground/70">{dateTime(ev.date)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
