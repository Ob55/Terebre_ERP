import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { DocTable, Empty, HelpPanel, PortalHead, Split } from '@/components/portal'
import { date as formatDate, money } from '@/lib/format'

export const metadata = { title: 'My Receipts' }

export default async function PortalReceipts() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: receipts } = await db.from('receipts')
    .select('id, receipt_no, receipt_date, total_received')
    .eq('customer_id', profile.customer_id!)
    .order('receipt_date', { ascending: false })

  return (
    <div>
      <PortalHead title="Receipts">Proof of every payment we received from you.</PortalHead>
      <Split>
        {!receipts?.length ? <Empty title="No receipts yet">After you pay, the receipt appears here.</Empty> : (
          <DocTable pdf={(id) => `/api/receipts/${id}/pdf`}
            cols={[{ header: 'Receipt' }, { header: 'Date', wide: true }, { header: 'Amount', right: true }]}
            rows={receipts.map((d) => ({ id: d.id, sub: formatDate(d.receipt_date), cells: [d.receipt_no, formatDate(d.receipt_date), money(d.total_received)] }))} />
        )}
        <aside><HelpPanel /></aside>
      </Split>
    </div>
  )
}
