import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { DocTable, Empty, HelpPanel, Pill, PortalHead, Split } from '@/components/portal'
import { JourneyTracker } from '@/components/journey'
import { DELIVERY, getJourney } from '@/lib/journey'
import { createAdminClient } from '@/lib/supabase/admin'
import { date as formatDate } from '@/lib/format'

export const metadata = { title: 'My Deliveries' }

export default async function PortalDeliveries() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: dns } = await db.from('delivery_notes')
    .select('id, dn_no, delivery_date, status')
    .eq('customer_id', profile.customer_id!)
    .order('delivery_date', { ascending: false })

  const j = await getJourney(createAdminClient(), profile.customer_id!)

  return (
    <div>
      <PortalHead title="Deliveries">Where your orders are.</PortalHead>
      {j.order && <div className="mb-6"><JourneyTracker j={j} here /></div>}
      <Split>
        {!dns?.length ? <Empty title="No deliveries yet">When an order is on its way, it appears here.</Empty> : (
          <DocTable pdf={(id) => `/api/delivery-notes/${id}/pdf`}
            cols={[{ header: 'Delivery note' }, { header: 'Date', wide: true }, { header: 'Status' }]}
            rows={dns.map((d) => ({ id: d.id, sub: formatDate(d.delivery_date), cells: [d.dn_no, formatDate(d.delivery_date), <Pill key="s" tone={DELIVERY[d.status]?.tone ?? 'wait'}>{DELIVERY[d.status]?.text ?? d.status}</Pill>] }))} />
        )}
        <aside><HelpPanel /></aside>
      </Split>
    </div>
  )
}
