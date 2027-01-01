import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { HelpPanel, Pill, PortalHead, Split, panel, textLink } from '@/components/portal'
import { FEE_SKU, MODES } from '@/lib/appointments'
import { dateTime } from '@/lib/format'
import { BookForm } from './book-form'

export const metadata = { title: 'Book an appointment' }

const STATUS: Record<string, { text: string; tone: 'good' | 'wait' | 'bad' }> = {
  awaiting_payment: { text: 'Waiting for payment', tone: 'wait' }, booked: { text: 'Booked', tone: 'good' }, confirmed: { text: 'Confirmed', tone: 'good' },
  in_progress: { text: 'In progress', tone: 'good' }, completed: { text: 'Done', tone: 'good' }, cancelled: { text: 'Cancelled', tone: 'bad' }, no_show: { text: 'Missed', tone: 'bad' },
}

export default async function BookPage({ searchParams }: { searchParams: Promise<{ consultant?: string | string[] }> }) {
  const me = await getProfile()
  if (!me || me.role !== 'customer' || !me.customer_id) redirect('/login')
  const db = createAdminClient()                           // patients cannot read these tables; only their own rows are picked
  const [{ data: fee }, { data: mine }, { consultant }] = await Promise.all([
    db.from('products').select('sell_price').eq('sku', FEE_SKU).eq('active', true).maybeSingle(),
    db.from('appointments').select('id, practitioner, mode, scheduled_at, status, sales_orders(invoices(id))')
      .eq('customer_id', me.customer_id).order('created_at', { ascending: false }).limit(5),
    searchParams,
  ])
  const tomorrow = new Date(new Date().getTime() + 27 * 3_600_000).toISOString().slice(0, 10)   // Nairobi is UTC+3

  return (
    <div>
      <PortalHead title="Book a 1:1 appointment">Talk to a specialist in person, by phone or by video.</PortalHead>
      <Split>
        {Number(fee?.sell_price) > 0
          ? <BookForm fee={Number(fee!.sell_price)} preselect={typeof consultant === 'string' ? consultant : null} minDate={tomorrow} />
          : <section className={`${panel} text-base`}>Booking is closed at the moment. Call us on +254 726 535597.</section>}
        <aside className="space-y-6">
          {mine && mine.length > 0 && (
            <section className={panel}>
              <h2 className="text-xl font-semibold tracking-tight">Your appointments</h2>
              <ul className="mt-2 divide-y">
                {mine.map((a) => {
                  const s = STATUS[a.status] ?? { text: a.status, tone: 'wait' as const }
                  const invoice = (a.sales_orders as unknown as { invoices: { id: string }[] } | null)?.invoices[0]?.id
                  return (
                    <li key={a.id} className="space-y-2 py-4 text-base">
                      <p className="font-semibold">{a.practitioner}</p>
                      <p className="text-muted-foreground">{dateTime(a.scheduled_at)}, {MODES.find((m) => m.key === a.mode)?.label}</p>
                      <div className="flex flex-wrap items-center gap-4"><Pill tone={s.tone}>{s.text}</Pill>
                        {a.status === 'awaiting_payment' && invoice && <Link href={`/portal/pay/${invoice}`} className={textLink}>Pay now</Link>}</div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          <p className="rounded-2xl bg-accent p-6 text-base leading-relaxed text-accent-foreground">Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.</p>
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
