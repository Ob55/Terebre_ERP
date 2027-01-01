import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { HelpPanel, PortalHead, Split } from '@/components/portal'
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
    <div>
      <PortalHead title="My account">{customer?.full_name}, patient {customer?.customer_no}</PortalHead>
      <Split>
        <div className="space-y-6">
      <AccountProfileForm customer={customer} />

      <BodyMetricsForm
        weightKg={hp?.weight_kg ? Number(hp.weight_kg) : null}
        heightCm={hp?.height_cm ? Number(hp.height_cm) : null}
        weightTargetKg={hp?.weight_target_kg ? Number(hp.weight_target_kg) : null}
        bmi={hp?.bmi ? Number(hp.bmi) : null}
      />
        </div>
        <aside className="space-y-6">
          {st?.paybill_no && (
            <section className="rounded-2xl bg-[#0E1F14] p-6 text-white md:p-7">
              <h2 className="text-xl font-semibold tracking-tight">Pay with M-Pesa</h2>
              <dl className="mt-5 space-y-4 text-base">
                <div><dt className="text-sm text-white/70">Paybill</dt><dd className="text-3xl font-semibold tabular-nums tracking-tight">{st.paybill_no}</dd></div>
                <div><dt className="text-sm text-white/70">Account number (your name)</dt><dd className="break-words text-xl font-semibold">{accountName(customer?.full_name ?? '')}</dd></div>
              </dl>
            </section>
          )}
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
