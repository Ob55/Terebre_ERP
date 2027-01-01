import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ShoppingCart } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { PanelTitle, PortalHead, darkBtn, panel } from '@/components/portal'
import { HealthReport } from '@/components/health-report'
import { PRESCRIPTION_FIELDS, PrescriptionCard, type Prescription } from '@/components/prescription-card'
import { CallStatus } from './call-status'
import { ConditionForm } from './condition-form'

export const metadata = { title: 'My Health' }

export default async function MyHealthPage() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient(), cid = profile.customer_id!
  const [{ data: customer }, { data: reports, error }, { data: rx, error: rxError }] = await Promise.all([
    db.from('customers').select('phone').eq('id', cid).single(),
    db.from('patient_conditions').select('id, created_at, conditions, feeling, medication, status, called_at').eq('customer_id', cid).order('created_at', { ascending: false }),
    db.from('prescriptions').select(PRESCRIPTION_FIELDS).eq('customer_id', cid).order('created_at', { ascending: false }),
  ])
  const prescriptions = (rx ?? []) as Prescription[]

  return (
    <div>
      <PortalHead title="My health">Tell the doctor how you are, and see what was prescribed.</PortalHead>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">

      {(prescriptions.length > 0 || rxError) && (
        <section className={`${panel} xl:col-start-2`}>
          <PanelTitle>Your prescriptions</PanelTitle>
          {rxError && <p className="text-sm text-destructive">Could not load this. Refresh the page.</p>}
          <div className="divide-y">
            {prescriptions.map((p) => (
              <PrescriptionCard key={p.id} p={p}>
                {!p.cancelled_at && (
                  <Link href={`/portal/shop?add=${p.prescription_items.map((i) => i.product_id).join(',')}`}
                        className={darkBtn}>
                    <ShoppingCart className="size-4" /> Order these
                  </Link>
                )}
              </PrescriptionCard>
            ))}
          </div>
        </section>
      )}

      <div className="xl:col-start-1 xl:row-span-2 xl:row-start-1"><ConditionForm phone={displayPhone(customer?.phone)} /></div>

      <section className={`${panel} xl:col-start-2`}>
        <PanelTitle>What you told the doctor</PanelTitle>
        {error ? <p className="text-base text-destructive">Could not load this. Refresh the page.</p>
          : reports.length === 0 ? <p className="text-base text-muted-foreground">Nothing yet.</p> : (
          <ul className="-mt-4 divide-y">
            {reports.map((r) => (
              <li key={r.id} className="space-y-3 py-4 last:pb-0">
                <div className="flex flex-wrap items-center gap-3">
                  <CallStatus status={r.status} calledAt={r.called_at} />
                  <span className="text-xs text-muted-foreground">Sent {dateTime(r.created_at)}</span>
                </div>
                <HealthReport report={r} />
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>
    </div>
  )
}
