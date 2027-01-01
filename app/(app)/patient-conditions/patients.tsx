import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { age, dateTime } from '@/lib/format'
import { CONTACT_BY, CONTACT_TIMES } from '@/lib/goals'
import { GENDER_LABEL } from '@/lib/patient'

type Row = {
  id: string; created_at: string; conditions: string[]; feeling: string; status: string; customer_id: string; goals: string[]; contact_by: string; contact_time: string | null; tries: number; warning_signs: string[]; cleared_at: string | null; person_name: string | null; person_age: number | null
  customers: { full_name: string; date_of_birth: string | null; gender: string | null; location: string | null }
}

export const about = (c: { date_of_birth: string | null; gender: string | null; location: string | null }) => {
  const years = age(c.date_of_birth)
  return [years === null ? null : `${years} years`, c.gender && GENDER_LABEL[c.gender], c.location].filter(Boolean).join(' · ')
}

// One card per patient, showing their newest report. Patients waiting for a call come first, longest wait on top.
export async function PatientCards({ recent = true }: { recent?: boolean }) {
  const supabase = await createClient()
  const get = (status: string) => supabase.from('patient_conditions')
    .select('id, created_at, conditions, feeling, status, customer_id, goals, contact_by, contact_time, tries, warning_signs, cleared_at, person_name, person_age, customers(full_name, date_of_birth, gender, location)').eq('status', status)
  const [w, c] = await Promise.all([
    get('waiting').order('created_at').limit(200),
    recent ? get('called').order('called_at', { ascending: false }).limit(100) : null,
  ])
  if (w.error || c?.error) throw new Error('Could not load the patients.')
  const waiting = new Map<string, Row>(), called = new Map<string, Row>()
  for (const r of w.data as unknown as Row[]) waiting.set(r.customer_id, r)         // the newest report replaces older ones
  for (const r of (c?.data ?? []) as unknown as Row[]) if (!waiting.has(r.customer_id) && !called.has(r.customer_id)) called.set(r.customer_id, r)

  return (
    <div className="space-y-8">
      <Group title={`Waiting for a call (${waiting.size})`} rows={[...waiting.values()]} empty="No patients waiting." />
      {called.size > 0 && <Group title="Called" rows={[...called.values()]} />}
    </div>
  )
}

function Group({ title, rows, empty }: { title: string; rows: Row[]; empty?: string }) {
  return (
    <section>
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <li key={r.customer_id}>
              <Link href={`/patient-conditions/${r.customer_id}`} className="group flex h-full flex-col gap-3 rounded-2xl bg-card p-5 neu-raised">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="break-words font-semibold">{r.customers.full_name}</p><p className="text-sm text-muted-foreground">{about(r.customers)}</p></div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5" />
                </div>
                {r.warning_signs.length > 0 && !r.cleared_at && <p className="rounded-lg bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900">Clinic first: warning sign ticked</p>}
                {r.person_name && <p className="text-sm">For {r.person_name}, {r.person_age} years{r.person_age! < 18 && ' (child)'}</p>}
                {r.goals.length > 0 && <p className="line-clamp-2 break-words text-sm font-semibold">{r.goals.join(', ')}</p>}
                {r.conditions.length > 0 && <p className="line-clamp-2 break-words text-sm font-medium text-[#3F7A22]">{r.conditions.join(', ')}</p>}
                <p className="line-clamp-2 break-words text-sm">{r.feeling}</p>
                <p className="mt-auto text-xs text-muted-foreground">{r.status === 'waiting' && `${CONTACT_BY[r.contact_by as keyof typeof CONTACT_BY]}${r.contact_time ? `, ${CONTACT_TIMES[r.contact_time as keyof typeof CONTACT_TIMES].toLowerCase()}` : ''}. ${r.tries ? `Tried ${r.tries} of 3. ` : ''}`}Sent {dateTime(r.created_at)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
