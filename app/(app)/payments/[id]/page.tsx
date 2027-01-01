import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime, money } from '@/lib/format'
import { displayPhone, normalizePhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ReasonForm } from '@/components/reason-form'
import { voidPayment } from '../actions'
import { MatchForm, UnmatchForm } from './match-forms'

const alnum = (s: string | null) => (s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

// How close two references are (edit distance), for typo suggestions.
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

export default async function PaymentPage(props: PageProps<'/payments/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const sp = await props.searchParams
  const supabase = await createClient()
  const { data: p } = await supabase.from('payments').select('*, customers(id, full_name, customer_no), invoices(sales_orders(id, so_no, source))').eq('id', id).maybeSingle()
  if (!p) notFound()
  const [{ data: allocs }, { data: credits }, { data: receipt }] = await Promise.all([
    supabase.from('payment_allocations').select('amount, invoices(id, invoice_no)').eq('payment_id', id),
    supabase.from('customer_credits').select('amount').eq('payment_id', id).gt('amount', 0),
    supabase.from('receipts').select('id, receipt_no').eq('payment_id', id).limit(1).maybeSingle(),
  ])
  const customer = p.customers as unknown as { id: string; full_name: string; customer_no: string } | null
  const order = (p.invoices as unknown as { sales_orders: { id: string; so_no: string; source: string } | null } | null)?.sales_orders
  const online = p.method === 'mpesa' && order?.source === 'web'

  let suggestions: { value: string; label: string; why: string }[] = []
  let invoiceOptions: { value: string; label: string }[] = []
  let customerOptions: { value: string; label: string }[] = []
  if (p.match_status === 'unmatched' && me.role !== 'viewer') {
    const [{ data: open }, { data: custs }] = await Promise.all([
      supabase.from('v_invoice_balance').select('id, invoice_no, customer_id, customer_name, phone, balance, invoice_date')
        .in('status', ['unpaid', 'part_paid', 'overdue']).order('invoice_date'),
      supabase.from('customers').select('id, full_name, customer_no, phone').eq('active', true).order('full_name'),
    ])
    const ref = alnum(p.bill_ref)
    const phone = normalizePhone(p.msisdn ?? '')
    const scored = (open ?? []).map((i) => {
      const why: string[] = []
      let score = 0
      const d = ref ? distance(ref, alnum(i.invoice_no)) : 99
      if (d <= 2) { score += 10 - d * 3; why.push(d === 0 ? 'account number matches' : `account number is ${d} character${d > 1 ? 's' : ''} off (likely typo)`) }
      if (ref && alnum(i.invoice_no).endsWith(ref.slice(-4)) && d > 2) { score += 2; why.push('same last digits') }
      if (Number(i.balance) === Number(p.amount)) { score += 5; why.push('amount equals the balance') }
      if (phone.length >= 12 && normalizePhone(i.phone) === phone) { score += 6; why.push('payer phone is the customer’s') }
      if (ref && normalizePhone(ref) === normalizePhone(i.phone)) { score += 6; why.push('account number is the customer’s phone') }
      return { i, score, why }
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)
    suggestions = scored.map(({ i, why }) => ({ value: `inv:${i.id}`, label: `${i.invoice_no} · ${i.customer_name} · ${money(i.balance)} due`, why: why.join(', ') }))
    invoiceOptions = (open ?? []).map((i) => ({ value: `inv:${i.id}`, label: `${i.invoice_no} · ${i.customer_name} · ${money(i.balance)}` }))
    customerOptions = (custs ?? []).map((c) => ({ value: `cus:${c.id}`, label: `${c.full_name} · ${c.customer_no} · ${displayPhone(c.phone)}` }))
  }

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={`Payment ${p.mpesa_trans_id ?? p.reference ?? ''}`} description={`${money(p.amount)} received ${dateTime(p.received_at)}`}>
        <StatusBadge status={p.match_status} className="text-sm" />
      </PageHeader>

      {sp.recorded && (
        <div role="status" className="rounded-lg border border-primary bg-accent p-4 text-sm">
          Payment recorded{sp.recorded === 'unmatched' ? ' but it is not matched to an invoice yet. Match it below.' : ' and matched. The receipt is emailed if the customer has an email.'}
        </div>
      )}

      <Card>
        <CardContent className="grid gap-4 pt-6 text-sm sm:grid-cols-3">
          {[
            ['Via', online ? p.source === 'mpesa' ? 'Website payment (M-Pesa)' : 'Website payment (Paybill code, confirmed by staff)' : p.source === 'mpesa' ? 'M-Pesa (automatic)' : `${p.method} (recorded by staff)`],
            ['Payer', [p.payer_name ?? customer?.full_name, p.msisdn && displayPhone(p.msisdn)].filter(Boolean).join(' · ') || '—'],
            ['Account number typed', p.bill_ref ?? '—'],
          ].map(([k, v]) => <div key={k}><p className="text-muted-foreground">{k}</p><p className="font-medium">{v}</p></div>)}
          {customer && <div><p className="text-muted-foreground">Customer</p><Link href={`/customers/${customer.id}`} className="font-medium hover:underline">{customer.full_name} ({customer.customer_no})</Link></div>}
          {online && <div><p className="text-muted-foreground">Online order</p><Link href={`/sales-orders/${order.id}`} className="font-medium hover:underline">{order.so_no}</Link></div>}
          {(allocs ?? []).map((a, k) => {
            const inv = a.invoices as unknown as { id: string; invoice_no: string }
            return <div key={k}><p className="text-muted-foreground">Applied to</p><Link href={`/invoices/${inv.id}`} className="font-medium hover:underline">{inv.invoice_no}</Link> {money(a.amount)}</div>
          })}
          {receipt && <div><p className="text-muted-foreground">Receipt number</p><Link href={`/receipts/${receipt.id}`} className="font-medium hover:underline">{receipt.receipt_no}</Link></div>}
          {(credits ?? []).length > 0 && <div><p className="text-muted-foreground">Held as credit</p><p className="font-medium">{money(credits!.reduce((s, c) => s + Number(c.amount), 0))}</p></div>}
          {p.manual_reason && <div className="sm:col-span-3"><p className="text-muted-foreground">Notes</p><p>{p.manual_reason}</p></div>}
        </CardContent>
      </Card>

      {p.match_status === 'unmatched' && me.role !== 'viewer' && (
        <Card>
          <CardHeader><CardTitle>Match this payment</CardTitle></CardHeader>
          <CardContent><MatchForm paymentId={p.id} suggestions={suggestions} invoices={invoiceOptions} customers={customerOptions} /></CardContent>
        </Card>
      )}
      {p.match_status === 'void' && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">Void: {p.void_reason}</div>
      )}
      {p.match_status !== 'void' && me.role === 'admin' && (
        <Card>
          <CardHeader><CardTitle>Admin</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {p.match_status !== 'unmatched' && <UnmatchForm paymentId={p.id} amount={Number(p.amount)} />}
            <ReasonForm action={voidPayment} id={p.id} button="Void payment"
              explain="For a payment recorded by mistake (wrong amount, duplicate, never received). It is unmatched, kept for the record, and left out of every total." />
          </CardContent>
        </Card>
      )}
      <Link href={`/audit?table=payments&record=${p.id}`} className="block text-xs underline">History</Link>
    </div>
  )
}
