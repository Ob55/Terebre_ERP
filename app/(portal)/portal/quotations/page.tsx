import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { DocTable, Empty, HelpPanel, Pill, PortalHead, Split } from '@/components/portal'
import { date as formatDate, money } from '@/lib/format'

export const metadata = { title: 'My Quotations' }

export default async function PortalQuotations() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: quotes } = await db.from('quotations')
    .select('id, quote_no, quote_date, valid_until, total, status')
    .eq('customer_id', profile.customer_id!)
    .order('quote_date', { ascending: false })

  return (
    <div>
      <PortalHead title="Quotations">Prices we have prepared for you.</PortalHead>
      <Split>
        {!quotes?.length ? <Empty title="No quotations yet">When we prepare a price for you, it appears here.</Empty> : (
          <DocTable pdf={(id) => `/api/quotations/${id}/pdf`}
            cols={[{ header: 'Quotation' }, { header: 'Date', wide: true }, { header: 'Valid until', wide: true }, { header: 'Amount', right: true }, { header: 'Status' }]}
            rows={quotes.map((d) => ({ id: d.id, sub: formatDate(d.quote_date), cells: [d.quote_no, formatDate(d.quote_date), formatDate(d.valid_until), money(d.total), <Pill key="s" tone={d.status === 'accepted' ? 'good' : d.status === 'expired' ? 'bad' : 'wait'}>{d.status.replace('_', ' ')}</Pill>] }))} />
        )}
        <aside><HelpPanel /></aside>
      </Split>
    </div>
  )
}
