import { notFound } from 'next/navigation'
import { Phone } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { isUuid } from '@/lib/shop/http'
import { TEST_SKU } from '@/lib/shop/catalogue'
import { PageHeader } from '@/components/page-header'
import { HealthReport } from '@/components/health-report'
import { PRESCRIPTION_FIELDS, PrescriptionCard, type Prescription } from '@/components/prescription-card'
import { CONTACT_BY, CONTACT_TIMES, suggestFor } from '@/lib/goals'
import { ClearWarningButton, MarkCalledButton, NoAnswerButton } from '../mark-called'
import { about } from '../patients'
import { CancelPrescription } from './cancel-button'
import { DietForm } from './diet-form'
import { PrescribeForm } from './prescribe-form'

export const metadata = { title: 'Patient' }

type Report = { id: string; created_at: string; conditions: string[]; feeling: string; medication: string | null; status: string; goals: string[]; allergies: string | null; care_for: string; person_name: string | null; person_age: number | null; relationship: string | null; contact_by: string; contact_time: string | null; tries: number; warning_signs: string[]; cleared_at: string | null; called_at: string | null; profiles: { full_name: string } | null }

export default async function PatientPage({ params }: { params: Promise<{ customerId: string }> }) {
  await requireRole('admin', 'lead', 'care')
  const { customerId } = await params
  if (!isUuid(customerId)) notFound()
  const db = await createClient()
  const [{ data: c }, reports, rx, products, diets] = await Promise.all([
    db.from('customers').select('full_name, phone, email, date_of_birth, gender, location').eq('id', customerId).maybeSingle(),
    db.from('patient_conditions').select('id, created_at, conditions, feeling, medication, status, called_at, goals, allergies, care_for, person_name, person_age, relationship, contact_by, contact_time, tries, warning_signs, cleared_at, profiles!patient_conditions_called_by_fkey(full_name)').eq('customer_id', customerId).order('created_at', { ascending: false }),
    db.from('prescriptions').select(PRESCRIPTION_FIELDS).eq('customer_id', customerId).order('created_at', { ascending: false }),
    db.from('products').select('id, name, pack_size, line').eq('active', true).neq('sku', TEST_SKU).order('line').order('name').order('sell_price'),
    db.from('diet_plans').select('id, title, created_at, created_by_name').eq('customer_id', customerId).order('created_at', { ascending: false }),
  ])
  if (reports.error || rx.error || products.error) throw new Error('Could not load this patient.')
  if (!c || (!reports.data.length && !rx.data.length)) notFound()     // a customer who never wrote to the doctor is not a patient
  const card = 'rounded-2xl bg-card p-5 neu-raised'
  const prescriptions = rx.data as Prescription[]

  return (
    <div className="space-y-6">
      <PageHeader title={c.full_name} description={about(c)} back="/patient-conditions" />

      <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
        <dl className="grid min-w-0 gap-x-10 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Phone</dt><dd className="font-medium">{displayPhone(c.phone)}</dd></div>
          <div className="min-w-0"><dt className="text-muted-foreground">Email</dt><dd className="break-all font-medium">{c.email ?? 'Not given'}</dd></div>
        </dl>
        <a href={`tel:+${c.phone}`} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sidebar px-5 text-sm font-medium text-white hover:bg-sidebar/90 sm:w-auto"><Phone className="size-4" /> Call {displayPhone(c.phone)}</a>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-semibold">What the patient says</h2>
          <ul className="mt-3 divide-y">
            {(reports.data as unknown as Report[]).map((r) => (
              <li key={r.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                {r.warning_signs.length > 0 && (
                  <div className={`rounded-xl p-4 text-sm ${r.cleared_at ? 'bg-muted' : 'bg-amber-100 text-amber-950'}`}>
                    <p className="font-semibold">{r.cleared_at ? `Warning sign, cleared ${dateTime(r.cleared_at)}` : 'Clinic first. They cannot order yet.'}</p>
                    <ul className="mt-1 list-disc pl-5">{r.warning_signs.map((s) => <li key={s}>{s}</li>)}</ul>
                    {!r.cleared_at && <ClearWarningButton id={r.id} />}
                  </div>
                )}
                {r.care_for === 'other' && <p className="text-sm"><span className="font-semibold">For {r.person_name}, {r.person_age} years</span>{r.relationship && ` (${r.relationship})`}{r.person_age! < 18 && '. A child: a doctor must advise before any product.'}</p>}
                {r.goals.length > 0 && <p className="text-sm"><span className="font-semibold">{r.goals.join(', ')}</span>{suggestFor(r.goals).length > 0 && <span className="block text-muted-foreground">Suggested in the journey plan: {suggestFor(r.goals).join(', ')}</span>}</p>}
                <HealthReport report={r} />
                {r.allergies && <p className="text-sm"><span className="text-xs text-muted-foreground">Allergies</span><br />{r.allergies}</p>}
                {r.status === 'waiting' && <p className="text-sm font-medium">{CONTACT_BY[r.contact_by as keyof typeof CONTACT_BY]}{r.contact_time && `, ${CONTACT_TIMES[r.contact_time as keyof typeof CONTACT_TIMES].toLowerCase()}`}</p>}
                <p className="text-xs text-muted-foreground">Sent {dateTime(r.created_at)}{r.called_at && <> · Called {dateTime(r.called_at)}{r.profiles?.full_name && ` by ${r.profiles.full_name}`}</>}</p>
                {r.status === 'waiting' && <div className="flex flex-wrap gap-3"><MarkCalledButton id={r.id} /><NoAnswerButton id={r.id} tries={r.tries} /></div>}
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-6">
          <section className={card}>
            <h2 className="mb-4 text-base font-semibold">Write a prescription</h2>
            <PrescribeForm customerId={customerId} products={products.data.map((p) => ({ id: p.id, line: p.line, label: [p.name, p.pack_size].filter(Boolean).join(', ') }))} />
          </section>
          <section className={card}>
            <h2 className="mb-4 text-base font-semibold">Write a diet plan</h2>
            {(diets.data ?? []).length > 0 && <ul className="mb-4 divide-y text-sm">{diets.data!.map((d) => <li key={d.id} className="py-2"><span className="font-medium">{d.title}</span> <span className="text-muted-foreground">{dateTime(d.created_at)}{d.created_by_name && `, ${d.created_by_name}`}</span></li>)}</ul>}
            <DietForm customerId={customerId} />
          </section>
          {prescriptions.length > 0 && (
            <section className={card}>
              <h2 className="mb-4 text-base font-semibold">Prescriptions</h2>
              <div className="divide-y">{prescriptions.map((p) => <PrescriptionCard key={p.id} p={p}>{!p.cancelled_at && <CancelPrescription id={p.id} />}</PrescriptionCard>)}</div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
