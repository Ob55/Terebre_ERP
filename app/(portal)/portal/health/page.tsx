import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { CallStatus } from './call-status'
import { ConditionForm } from './condition-form'

export const metadata = { title: 'My Health' }

export default async function MyHealthPage() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const [{ data: customer }, { data: conditions, error }] = await Promise.all([
    db.from('customers').select('phone').eq('id', profile.customer_id!).single(),
    db.from('patient_conditions').select('id, created_at, condition, status, called_at')
      .eq('customer_id', profile.customer_id!).order('created_at', { ascending: false }),
  ])

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">My Health</h1>
      <ConditionForm phone={displayPhone(customer?.phone)} />
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">What you told us</h2>
        {error ? <p className="mt-3 text-sm text-destructive">Could not load this. Refresh the page.</p>
          : conditions.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nothing yet.</p> : (
          <ul className="mt-1 divide-y">
            {conditions.map((c) => (
              <li key={c.id} className="space-y-2 py-4 last:pb-0">
                <p className="whitespace-pre-wrap break-words text-sm">{c.condition}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <CallStatus status={c.status} calledAt={c.called_at} />
                  <span className="text-xs text-muted-foreground">Sent {dateTime(c.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
