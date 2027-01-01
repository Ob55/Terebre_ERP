import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getFreshProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { HelpPanel, PortalHead, Split, panel } from '@/components/portal'
import { dateTime, money } from '@/lib/format'
import { payState } from '@/lib/mpesa/portal'
import { displayPhone } from '@/lib/phone'
import { isUuid } from '@/lib/shop/http'
import { MpesaPay } from '../mpesa-pay'

export const metadata = { title: 'Pay' }

export default async function PayPage({ params }: { params: Promise<{ invoice: string }> }) {
  const me = await getFreshProfile()
  if (!me?.active || me.role !== 'customer' || !me.customer_id) redirect('/login')
  const { invoice: id } = await params
  if (!isUuid(id)) notFound()
  const db = createAdminClient()
  const first = await payState(db, me.customer_id, id)         // null unless it is this patient's own invoice
  if (!first) notFound()
  const [{ data: inv }, { data: st }, { data: customer }] = await Promise.all([
    db.from('invoices').select('invoice_no, total, so_id, invoice_lines(description, qty, line_total)').eq('id', id).eq('customer_id', me.customer_id).single(),
    db.from('settings').select('paybill_no').eq('id', 1).single(),
    db.from('customers').select('phone').eq('id', me.customer_id).single(),
  ])
  if (!inv) notFound()
  const { data: visit } = inv.so_id
    ? await db.from('appointments').select('scheduled_at, practitioner').eq('so_id', inv.so_id).maybeSingle() : { data: null }
  const lines = inv.invoice_lines as unknown as { description: string; qty: number; line_total: number }[]
  const open = first.state !== 'paid' && first.state !== 'cancelled'

  return (
    <div>
      <Link href={visit ? '/portal/book' : '/portal/invoices'} className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-base font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-5" /> {visit ? 'Appointments' : 'Invoices'}</Link>
      <PortalHead title={visit ? 'Your appointment' : `Invoice ${inv.invoice_no}`}>
        {visit ? `${visit.practitioner}, ${dateTime(visit.scheduled_at)}` : undefined}
      </PortalHead>
      <Split>
        <div className="space-y-6">
          <MpesaPay invoiceId={id} first={first} phone={displayPhone(customer?.phone)}
            paidNote={visit ? 'Your appointment is booked. We will call you to confirm the time.' : 'Thank you. We email your receipt if we have your email address.'} />
          {open && st?.paybill_no && (
            <details className={panel}>
              <summary className="cursor-pointer text-base font-semibold">Or pay with the Paybill yourself</summary>
              <dl className="mt-4 divide-y text-base">
                {[['Business number', st.paybill_no], ['Account number', inv.invoice_no], ['Amount', money(first.owed)]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
                ))}
              </dl>
              <p className="mt-3 text-base text-muted-foreground">Use the account number exactly as shown, so the payment finds this invoice.</p>
            </details>
          )}
        </div>
        <aside className="space-y-6">
          <section className={panel}>
            <h2 className="text-xl font-semibold tracking-tight">What you are paying for</h2>
            <ul className="mt-3 divide-y text-base">
              {lines.map((l, n) => <li key={n} className="flex justify-between gap-4 py-3"><span>{Number(l.qty) === 1 ? '' : `${Number(l.qty)} × `}{l.description}</span><span className="shrink-0 tabular-nums">{money(l.line_total)}</span></li>)}
              <li className="flex justify-between gap-4 pt-3 font-semibold"><span>Total</span><span className="tabular-nums">{money(inv.total)}</span></li>
              {open && first.owed !== Number(inv.total) && <li className="flex justify-between gap-4 pt-3 font-semibold"><span>Still to pay</span><span className="tabular-nums">{money(first.owed)}</span></li>}
            </ul>
          </section>
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
