import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { accountName } from '@/lib/shop/patient'
import { AccountProfileForm } from './account-form'
import { BodyMetricsForm } from './body-metrics-form'

export const metadata = { title: 'My Account' }

export default async function AccountPage() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const [{ data: customer }, { data: st }, { data: hp }] = await Promise.all([
    db.from('customers').select('id, customer_no, full_name, email, phone, location, type').eq('id', profile.customer_id!).single(),
    db.from('settings').select('paybill_no').eq('id', 1).single(),
    db.from('health_profiles').select('weight_kg, height_cm, weight_target_kg, bmi').eq('customer_id', profile.customer_id!).maybeSingle(),
  ])

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">My Account</h1>

      <div className="rounded-xl border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-[#7ED957]/15 text-lg font-bold text-[#3F7A22]">
            {(customer?.full_name ?? 'C').charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-lg font-semibold">{customer?.full_name}</p>
            <p className="text-sm text-muted-foreground">
              Patient {customer?.customer_no}
            </p>
          </div>
        </div>
      </div>

      <AccountProfileForm customer={customer} />

      <BodyMetricsForm
        weightKg={hp?.weight_kg ? Number(hp.weight_kg) : null}
        heightCm={hp?.height_cm ? Number(hp.height_cm) : null}
        weightTargetKg={hp?.weight_target_kg ? Number(hp.weight_target_kg) : null}
        bmi={hp?.bmi ? Number(hp.bmi) : null}
      />

      <div className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Support</h2>
        <div className="mt-3 space-y-1 text-sm">
          <p>Phone: <strong>+254 726 535597</strong></p>
          <p>Email: <strong>accounts@terebra.africa</strong></p>
          {st?.paybill_no && <p>M-Pesa: Paybill <strong>{st.paybill_no}</strong>, Account number <strong>{accountName(customer?.full_name ?? '')}</strong> (your name)</p>}
        </div>
      </div>
    </div>
  )
}
