import { requireRole } from '@/lib/auth'
import { ProcessPaymentButton } from '@/components/process-payment'
import { createClient } from '@/lib/supabase/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { StatBar, TabNav } from '@/components/record'
import { RecordList, type RecordRow } from '@/components/record-list'
import { clock, dayLabel, money, todayNairobi } from '@/lib/format'
import { allRows } from '@/lib/paging'
import { paidVia, payerOf, payerPhone } from '@/lib/payer'
import { ConfirmCodes, type PendingCode } from './confirm-codes'

type Payment = {
  id: string; received_at: string; source: string; method: string; mpesa_trans_id: string | null; reference: string | null
  payer_name: string | null; amount: number; bill_ref: string | null; match_status: string
  msisdn: string | null; stk_requests: { phone: string }[]; payment_codes: { phone: string }[]
  customers: { full_name: string; customer_no: string } | null
  invoices: { invoice_no: string; sales_orders: { so_no: string; source: string } | null } | null
}

const nairobiDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' })
const LIMIT = 2000   // the newest payments in the list; search and CSV cover these
const COLUMNS = [
  ['code', 'Code / ref'], ['received', 'Received'], ['via', 'Paid by'], ['payer', 'Payer'], ['phone', 'Phone'], ['bill_ref', 'Account typed'],
  ['customer', 'Customer'], ['invoice', 'Invoice'], ['order', 'Order'], ['amount', 'Amount', 'money'], ['status', 'Status', 'status'],
].map(([key, header, kind]) => ({ key, header, kind: kind as 'money' | 'status' | undefined }))

// Totals since the 1st. Void payments are left out.
async function monthTotals(db: Awaited<ReturnType<typeof createClient>>) {
  const today = todayNairobi(), out = { today: 0, todayCount: 0, month: 0, monthCount: 0, web: 0, webCount: 0 }
  const rows = await allRows((from, to) => db.from('payments').select('amount, received_at, method, invoices(sales_orders(source))')
    .gte('received_at', `${today.slice(0, 8)}01T00:00:00+03:00`).neq('match_status', 'void').order('received_at').order('id').range(from, to), Infinity)
  for (const p of rows) {
    const amount = Number(p.amount)
    out.month += amount; out.monthCount++
    if (nairobiDay.format(new Date(p.received_at)) === today) { out.today += amount; out.todayCount++ }
    if (p.method === 'mpesa' && (p.invoices as unknown as Payment['invoices'])?.sales_orders?.source === 'web') { out.web += amount; out.webCount++ }
  }
  return out
}

export default async function PaymentsPage(props: PageProps<'/payments'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'unmatched' || sp.tab === 'website' || sp.tab === 'confirm' ? sp.tab : 'all'
  const supabase = await createClient()
  // A website payment is an M-Pesa payment on the invoice of an online order.
  const web = tab === 'website' ? '!inner' : ''
  const list = (from: number, to: number) => {
    let q = supabase.from('payments')
      .select(`id, received_at, source, method, mpesa_trans_id, reference, payer_name, amount, bill_ref, match_status, msisdn, stk_requests(phone), payment_codes(phone), customers(full_name, customer_no), invoices${web}(invoice_no, sales_orders${web}(so_no, source))`)
      .order('received_at', { ascending: false }).order('id').range(from, to)
    if (tab === 'unmatched') q = q.eq('match_status', 'unmatched')
    if (tab === 'website') q = q.eq('method', 'mpesa').eq('invoices.sales_orders.source', 'web')
    return q as unknown as PromiseLike<{ data: Payment[] | null; error: { message: string } | null }>
  }
  const [data, { count: unmatched }, { data: codes }, { data: st }, totals] = await Promise.all([
    allRows(list, LIMIT),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('match_status', 'unmatched'),
    supabase.from('payment_codes').select('id, code, payer_name, phone, amount, created_at, sales_orders(id, so_no)').eq('status', 'pending').order('created_at'),
    supabase.from('settings').select('paybill_no').eq('id', 1).single(),
    monthTotals(supabase),
  ])
  const pending = (codes ?? []) as unknown as PendingCode[]
  const waiting = { unmatched: unmatched ?? 0, confirm: pending.length } as Record<string, number>
  const rows: RecordRow[] = data.map((p) => {
    const c = p.customers, so = p.invoices?.sales_orders, who = payerOf(p.payer_name, c?.full_name)
    const phone = payerPhone(p.msisdn, p.stk_requests[0]?.phone, p.payment_codes[0]?.phone), via = paidVia(p, so?.source === 'web')
    const code = p.mpesa_trans_id ?? p.reference ?? '—', customer = c ? `${c.full_name} (${c.customer_no})` : '', invoice = p.invoices?.invoice_no
    return {
      id: p.id, href: `/payments/${p.id}`, day: dayLabel(p.received_at), title: who.name, titleNote: [phone, who.from === 'customer' && 'customer name'].filter(Boolean).join(', ') || via,
      code, codeNote: `${clock(p.received_at)}, ${via}`,
      about: invoice ? [invoice, so?.so_no].filter(Boolean).join(' / ') : p.bill_ref ? `Typed: ${p.bill_ref}` : customer || 'No account number', aboutNote: invoice && customer,
      status: p.match_status, amount: money(p.amount), struck: p.match_status === 'void',
      data: { code, received: p.received_at, via, payer: who.name, phone, bill_ref: p.bill_ref, customer, invoice: invoice ?? '', order: so?.so_no ?? '', amount: Number(p.amount), status: p.match_status },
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
      <StatBar items={[
        { label: 'Received today', value: money(totals.today), note: count(totals.todayCount) },
        { label: 'This month', value: money(totals.month), note: count(totals.monthCount) },
        { label: 'From the website, this month', value: money(totals.web), note: count(totals.webCount) },
        { label: 'Need your attention', value: attention, note: attention ? `${waiting.unmatched} unmatched, ${waiting.confirm} to confirm` : 'All payments are matched' },
      ]} />
      <TabNav label="Payment lists" current={tab} tabs={[
        { key: 'all', label: 'All', href: '/payments' }, { key: 'website', label: 'Website payments', href: '/payments?tab=website' },
        { key: 'confirm', label: 'To confirm', href: '/payments?tab=confirm', count: waiting.confirm }, { key: 'unmatched', label: 'Unmatched', href: '/payments?tab=unmatched', count: waiting.unmatched },
      ]} />
      {tab === 'unmatched' && (
        <p className="mb-4 max-w-[80ch] text-[15px] text-muted-foreground">
          SOP: clear this queue daily by 10am. Use the payer name, amount and the account number they typed. Anything unidentified after 3 days goes to Admin.
        </p>
      )}
      {tab === 'confirm' ? <ConfirmCodes codes={pending} paybill={st?.paybill_no ?? null} canDecide={me.role !== 'viewer'} />
        : <RecordList key={tab} rows={rows} limit={LIMIT} columns={COLUMNS} heads={['Payer', 'Code', 'For', 'Status', 'Amount']} noun={['payment', 'payments']}
            filename={`payments-${tab}`} searchPlaceholder="Search name, code, phone or invoice"
            empty={tab === 'unmatched' ? 'Nothing to match. All payments are reconciled.' : tab === 'website' ? 'No website payments yet.' : 'No payments yet.'} />}
    </div>
  )
}
