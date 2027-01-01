import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { ProcessPaymentButton } from '@/components/process-payment'
import { createClient } from '@/lib/supabase/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { date, money, todayNairobi } from '@/lib/format'
import { paidVia, payerOf, payerPhone } from '@/lib/payer'
import { cn } from '@/lib/utils'
import { PaymentsList, type PaymentRow } from './payments-list'
import { ConfirmCodes, type PendingCode } from './confirm-codes'

type Payment = {
  id: string; received_at: string; source: string; method: string; mpesa_trans_id: string | null; reference: string | null
  payer_name: string | null; amount: number; bill_ref: string | null; match_status: string
  msisdn: string | null; stk_requests: { phone: string }[]; payment_codes: { phone: string }[]
  customers: { full_name: string; customer_no: string } | null
  invoices: { invoice_no: string; sales_orders: { so_no: string; source: string } | null } | null
}

const nairobiDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' })
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' })

// Totals since the 1st, read 1,000 at a time (the most the API returns at once). Void payments are left out.
async function monthTotals(db: Awaited<ReturnType<typeof createClient>>) {
  const today = todayNairobi(), out = { today: 0, todayCount: 0, month: 0, monthCount: 0, web: 0, webCount: 0 }
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('payments').select('amount, received_at, method, invoices(sales_orders(source))')
      .gte('received_at', `${today.slice(0, 8)}01T00:00:00+03:00`).neq('match_status', 'void').order('received_at').order('id').range(from, from + 999)
    if (error) throw new Error(error.message)
    for (const p of data) {
      const amount = Number(p.amount)
      out.month += amount; out.monthCount++
      if (nairobiDay.format(new Date(p.received_at)) === today) { out.today += amount; out.todayCount++ }
      if (p.method === 'mpesa' && (p.invoices as unknown as Payment['invoices'])?.sales_orders?.source === 'web') { out.web += amount; out.webCount++ }
    }
    if (data.length < 1000) return out
  }
}

export default async function PaymentsPage(props: PageProps<'/payments'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'unmatched' || sp.tab === 'website' || sp.tab === 'confirm' ? sp.tab : 'all'
  const supabase = await createClient()
  // A website payment is an M-Pesa payment on the invoice of an online order.
  const web = tab === 'website' ? '!inner' : ''
  let q = supabase.from('payments')
    .select(`id, received_at, source, method, mpesa_trans_id, reference, payer_name, amount, bill_ref, match_status, msisdn, stk_requests(phone), payment_codes(phone), customers(full_name, customer_no), invoices${web}(invoice_no, sales_orders${web}(so_no, source))`)
    .order('received_at', { ascending: false }).limit(500)
  if (tab === 'unmatched') q = q.eq('match_status', 'unmatched')
  if (tab === 'website') q = q.eq('method', 'mpesa').eq('invoices.sales_orders.source', 'web')
  const [{ data, error }, { count: unmatched }, { data: codes }, { data: st }, totals] = await Promise.all([
    q,
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('match_status', 'unmatched'),
    supabase.from('payment_codes').select('id, code, payer_name, phone, amount, created_at, sales_orders(id, so_no)').eq('status', 'pending').order('created_at'),
    supabase.from('settings').select('paybill_no').eq('id', 1).single(),
    monthTotals(supabase),
  ])
  const pending = (codes ?? []) as unknown as PendingCode[]
  const waiting = { unmatched: unmatched ?? 0, confirm: pending.length } as Record<string, number>
  if (error) throw new Error(error.message)
  const today = todayNairobi(), yesterday = nairobiDay.format(new Date(new Date(`${today}T12:00:00+03:00`).getTime() - 86_400_000))
  const rows: PaymentRow[] = ((data ?? []) as unknown as Payment[]).map((p) => {
    const c = p.customers, so = p.invoices?.sales_orders, who = payerOf(p.payer_name, c?.full_name), day = nairobiDay.format(new Date(p.received_at))
    return {
      id: p.id, day: day === today ? 'Today' : day === yesterday ? 'Yesterday' : date(p.received_at), time: clock.format(new Date(p.received_at)), received: p.received_at,
      code: p.mpesa_trans_id ?? p.reference ?? '—', payer: who.name, payerNote: who.from === 'customer' ? 'customer name' : '',
      phone: payerPhone(p.msisdn, p.stk_requests[0]?.phone, p.payment_codes[0]?.phone), via: paidVia(p, so?.source === 'web'),
      bill_ref: p.bill_ref ?? '', customer: c ? `${c.full_name} (${c.customer_no})` : '', invoice: p.invoices?.invoice_no ?? '', order: so?.so_no ?? '',
      amount: Number(p.amount), status: p.match_status,
    }
  })
  const count = (n: number) => `${n} ${n === 1 ? 'payment' : 'payments'}`
  const attention = waiting.unmatched + waiting.confirm
  return (
    <div>
      <AutoRefresh />
      <PageHeader title="Payments" description="M-Pesa paybill payments post and match themselves. Staff handle the exceptions.">
        {me.role !== 'viewer' && <ProcessPaymentButton isAdmin={me.role === 'admin'} />}
      </PageHeader>
      <dl className="mb-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[#2C3D32] xl:grid-cols-4">
        {[
          { label: 'Received today', value: money(totals.today), note: count(totals.todayCount) },
          { label: 'This month', value: money(totals.month), note: count(totals.monthCount) },
          { label: 'From the website, this month', value: money(totals.web), note: count(totals.webCount) },
          { label: 'Need your attention', value: String(attention), note: attention ? `${waiting.unmatched} unmatched, ${waiting.confirm} to confirm` : 'All payments are matched' },
        ].map((t) => (
          <div key={t.label} className="bg-[#0E1F14] px-4 py-5 text-white md:px-6 md:py-6">
            <dt className="text-sm text-white/70">{t.label}</dt>
            <dd className="mt-2 text-xl font-semibold tabular-nums tracking-tight md:text-[28px] md:leading-tight">{t.value}<span className="mt-1 block text-sm font-normal tracking-normal text-white/70">{t.note}</span></dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Payment lists" className="mb-5 flex gap-6 overflow-x-auto border-b [scrollbar-width:none]">
        {([['all', 'All', '/payments'], ['website', 'Website payments', '/payments?tab=website'], ['confirm', 'To confirm', '/payments?tab=confirm'], ['unmatched', 'Unmatched', '/payments?tab=unmatched']] as const).map(([key, label, href]) => (
          <Link key={key} href={href} aria-current={tab === key ? 'page' : undefined} className={cn('-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 text-[15px] transition-colors', tab === key ? 'border-[#4A8C2A] font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {label}{waiting[key] ? <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-white">{waiting[key]}</span> : null}
          </Link>
        ))}
      </nav>
      {tab === 'unmatched' && (
        <p className="mb-4 max-w-[80ch] text-[15px] text-muted-foreground">
          SOP: clear this queue daily by 10am. Use the payer name, amount and the account number they typed. Anything unidentified after 3 days goes to Admin.
        </p>
      )}
      {tab === 'confirm' ? <ConfirmCodes codes={pending} paybill={st?.paybill_no ?? null} canDecide={me.role !== 'viewer'} />
        : <PaymentsList key={tab} rows={rows} capped={rows.length === 500} filename={`payments-${tab}`}
            empty={tab === 'unmatched' ? 'Nothing to match. All payments are reconciled.' : tab === 'website' ? 'No website payments yet.' : 'No payments yet.'} />}
    </div>
  )
}
