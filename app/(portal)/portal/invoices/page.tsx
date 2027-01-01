import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { DocTable, Empty, HelpPanel, Pill, PortalHead, Split, primaryBtn } from '@/components/portal'
import { date as formatDate, money } from '@/lib/format'

export const metadata = { title: 'My Invoices' }

export default async function PortalInvoices() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const [{ data: invoices }, { data: st }] = await Promise.all([
    db.from('invoices').select('id, invoice_no, invoice_date, total, amount_paid, credited, status')
      .eq('customer_id', profile.customer_id!).order('invoice_date', { ascending: false }),
    db.from('settings').select('paybill_no').eq('id', 1).single(),
  ])

  const isPaid = (inv: { status: string }) => inv.status === 'paid'

  const owed = (i: { total: number; amount_paid: number; credited: number; status: string }) => (i.status === 'paid' || i.status === 'void' ? 0 : Math.max(0, Number(i.total) - Number(i.amount_paid) - Number(i.credited)))
  const due = (invoices ?? []).reduce((s, i) => s + owed(i), 0)

  return (
    <div>
      <PortalHead title="Invoices">Your purchase history with Terebra Botanicals.</PortalHead>
      <Split>
        {!invoices?.length ? (
          <Empty title="No invoices yet" action={<Link href="/portal/shop" className={primaryBtn}>Visit the shop</Link>}>When you order, the invoice appears here and you can download it.</Empty>
        ) : (
          <DocTable pdf={(id) => `/api/invoices/${id}/pdf`}
            cols={[{ header: 'Invoice' }, { header: 'Date', wide: true }, { header: 'Total', right: true }, { header: 'Still to pay', right: true, widest: true }, { header: 'Status' }]}
            rows={invoices.map((i) => ({ id: i.id, sub: formatDate(i.invoice_date), cells: [
              i.invoice_no, formatDate(i.invoice_date), money(i.total), money(owed(i)),
              owed(i) > 0
                ? <Link key="s" href={`/portal/pay/${i.id}`} className="inline-flex min-h-10 items-center rounded-lg bg-primary px-3 font-semibold md:px-4 text-primary-foreground hover:bg-[#83C957]">Pay</Link>
                : <Pill key="s" tone={isPaid(i) ? 'good' : 'wait'}>{i.status === 'void' ? 'Cancelled' : isPaid(i) ? 'Paid' : 'Unpaid'}</Pill>,
            ] }))} />
        )}
        <aside className="space-y-6">
          <section className="rounded-2xl bg-[#0E1F14] p-6 text-white md:p-7">
            <h2 className="text-sm text-white/70">You still owe</h2>
            <p className="mt-2 text-4xl font-semibold tabular-nums tracking-tight">{money(due)}</p>
            {due > 0 && st?.paybill_no ? (
              <dl className="mt-6 space-y-3 border-t border-white/15 pt-5 text-base">
                <div className="flex justify-between gap-4"><dt className="text-white/70">M-Pesa Paybill</dt><dd className="font-semibold">{st.paybill_no}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-white/70">Account number</dt><dd className="text-right font-semibold">The invoice number</dd></div>
              </dl>
            ) : due === 0 && <p className="mt-4 text-base text-white/70">Everything is paid. Thank you.</p>}
          </section>
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
