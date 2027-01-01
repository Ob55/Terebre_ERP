import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Download } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime, money } from '@/lib/format'
import { displayPhone, normalizePhone } from '@/lib/phone'
import { paidVia, payerOf, payerPhone } from '@/lib/payer'
import { StatusBadge } from '@/components/status-badge'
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

type Applied = { id: string; invoice_no: string; total: number; amount_paid: number; credited: number; status: string; invoice_lines: { description: string; qty: number; line_total: number }[] }

const panel = 'rounded-2xl border bg-card p-5 md:p-7', heading = 'text-xl font-semibold tracking-tight', link = 'font-semibold text-[#3F7A22] underline-offset-4 hover:underline'

export default async function PaymentPage(props: PageProps<'/payments/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const sp = await props.searchParams
  const supabase = await createClient()
  const { data: p } = await supabase.from('payments').select('*, customers(id, full_name, customer_no, phone, email), invoices(sales_orders(id, so_no, source))').eq('id', id).maybeSingle()
  if (!p) notFound()
  const [{ data: allocs }, { data: credits }, { data: receipt }, { data: prompt }, { data: typed }, { data: others }] = await Promise.all([
    supabase.from('payment_allocations').select('amount, invoices(id, invoice_no, total, amount_paid, credited, status, invoice_lines(description, qty, line_total))').eq('payment_id', id),
    supabase.from('customer_credits').select('amount').eq('payment_id', id).gt('amount', 0),
    supabase.from('receipts').select('id, receipt_no, created_at, sent_at').eq('payment_id', id).limit(1).maybeSingle(),
    supabase.from('stk_requests').select('created_at, phone, created_by').eq('payment_id', id).limit(1).maybeSingle(),
    supabase.from('payment_codes').select('created_at, phone').eq('payment_id', id).limit(1).maybeSingle(),
    p.customer_id ? supabase.from('payments').select('id, received_at, amount, mpesa_trans_id, reference, match_status').eq('customer_id', p.customer_id).neq('id', id).order('received_at', { ascending: false }).limit(5)
      : Promise.resolve({ data: [] }),
  ])
  const staffIds = [...new Set([p.created_by, p.matched_by, prompt?.created_by].filter(Boolean))] as string[]
  const { data: people } = staffIds.length ? await supabase.from('profiles').select('id, full_name').in('id', staffIds) : { data: [] }
  const staff = (who: string | null | undefined) => people?.find((x) => x.id === who)?.full_name
  const customer = p.customers as unknown as { id: string; full_name: string; customer_no: string; phone: string | null; email: string | null } | null
  const order = (p.invoices as unknown as { sales_orders: { id: string; so_no: string; source: string } | null } | null)?.sales_orders
  const online = p.method === 'mpesa' && order?.source === 'web'
  const payer = payerOf(p.payer_name, customer?.full_name), phone = payerPhone(p.msisdn, prompt?.phone, typed?.phone)
  const applied = ((allocs ?? []) as unknown as { amount: number; invoices: Applied }[])
  const held = (credits ?? []).reduce((s, c) => s + Number(c.amount), 0)

  const steps = [
    prompt && { at: prompt.created_at, title: `Payment request sent to ${displayPhone(prompt.phone)}`, by: staff(prompt.created_by) ?? 'By the customer, online' },
    typed && { at: typed.created_at, title: 'Customer typed the M-Pesa code', by: typed.phone ? displayPhone(typed.phone) : '' },
    { at: p.received_at, title: `${money(p.amount)} received`, by: p.source === 'mpesa' ? 'Reported by M-Pesa' : `Recorded by ${staff(p.created_by) ?? 'staff'}` },
    p.matched_at && p.match_status !== 'unmatched' && { at: p.matched_at, title: applied.length ? `Matched to ${applied.map((a) => a.invoices.invoice_no).join(', ')}` : 'Held as customer credit', by: staff(p.matched_by) ?? 'Automatic' },
    receipt && { at: receipt.created_at, title: `Receipt ${receipt.receipt_no} issued`, by: '' },
    receipt?.sent_at && { at: receipt.sent_at, title: 'Receipt emailed', by: customer?.email ?? '' },
    p.voided_at && { at: p.voided_at, title: 'Payment voided', by: p.void_reason ?? '' },
  ].filter((x) => !!x).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))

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
    const from = normalizePhone(phone)   // M-Pesa scrambles the number on Paybill payments; then this is empty
    const scored = (open ?? []).map((i) => {
      const why: string[] = []
      let score = 0
      const d = ref ? distance(ref, alnum(i.invoice_no)) : 99
      if (d <= 2) { score += 10 - d * 3; why.push(d === 0 ? 'account number matches' : `account number is ${d} character${d > 1 ? 's' : ''} off (likely typo)`) }
      if (ref && alnum(i.invoice_no).endsWith(ref.slice(-4)) && d > 2) { score += 2; why.push('same last digits') }
      if (Number(i.balance) === Number(p.amount)) { score += 5; why.push('amount equals the balance') }
      if (from.length >= 12 && normalizePhone(i.phone) === from) { score += 6; why.push('payer phone is the customer’s') }
      if (ref && normalizePhone(ref) === normalizePhone(i.phone)) { score += 6; why.push('account number is the customer’s phone') }
      return { i, score, why }
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)
    suggestions = scored.map(({ i, why }) => ({ value: `inv:${i.id}`, label: `${i.invoice_no} · ${i.customer_name} · ${money(i.balance)} due`, why: why.join(', ') }))
    invoiceOptions = (open ?? []).map((i) => ({ value: `inv:${i.id}`, label: `${i.invoice_no} · ${i.customer_name} · ${money(i.balance)}` }))
    customerOptions = (custs ?? []).map((c) => ({ value: `cus:${c.id}`, label: `${c.full_name} · ${c.customer_no} · ${displayPhone(c.phone)}` }))
  }

  const facts: [string, React.ReactNode][] = [
    [p.method === 'mpesa' ? 'M-Pesa code' : 'Reference', <span key="c" className="font-mono">{p.mpesa_trans_id ?? p.reference ?? '—'}</span>],
    ['Date and time', dateTime(p.received_at)],
    [payer.from === 'customer' ? 'Payer (from the customer record)' : 'Payer', payer.name || 'Name not known'],
    ...(p.payer_name && p.payer_name.trim() !== payer.name ? [['Name M-Pesa sent', p.payer_name] as [string, React.ReactNode]] : []),
    ['Phone', phone || (p.msisdn ? 'Hidden by M-Pesa' : '—')],
    ['Account number typed', p.bill_ref || '—'],
    ['How it was paid', paidVia(p, online)],
    ...(online ? [['Online order', <Link key="o" href={`/sales-orders/${order.id}`} className={link}>{order.so_no}</Link>] as [string, React.ReactNode]] : []),
  ]

  return (
    <div className="space-y-6">
      <div>
        <Link href={online ? '/payments?tab=website' : '/payments'} className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Payments</Link>
      </div>
      {sp.recorded && (
        <div role="status" className="rounded-xl bg-accent p-4 text-[15px]">
          Payment recorded{sp.recorded === 'unmatched' ? ' but it is not matched to an invoice yet. Match it below.' : ' and matched. The receipt is emailed if the customer has an email.'}
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 rounded-2xl bg-[#0E1F14] p-6 text-white md:p-8">
        <div className="min-w-0">
          <p className="text-[15px] text-white/70">Paid by</p>
          <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight md:text-4xl">{payer.name || 'Name not known'}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-white/80"><StatusBadge status={p.match_status} className="px-2.5 py-1 text-[13px]" />{[phone, dateTime(p.received_at)].filter(Boolean).join(', ')}</p>
        </div>
        <p className={`text-3xl font-semibold tabular-nums tracking-tight md:text-5xl ${p.match_status === 'void' ? 'line-through opacity-60' : ''}`}>{money(p.amount)}</p>
      </header>
      {p.match_status === 'void' && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-[15px]">Void: {p.void_reason}</div>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="space-y-6">
          {p.match_status === 'unmatched' && me.role !== 'viewer' && (
            <section className={panel}>
              <h2 className={`${heading} mb-5`}>Match this payment</h2>
              <MatchForm paymentId={p.id} suggestions={suggestions} invoices={invoiceOptions} customers={customerOptions} />
            </section>
          )}

          <section className={panel}>
            <h2 className={heading}>Payment details</h2>
            <dl className="mt-5 grid gap-x-10 gap-y-5 text-[15px] sm:grid-cols-2">
              {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-muted-foreground">{k}</dt><dd className="mt-0.5 break-words font-medium">{v}</dd></div>)}
              {p.manual_reason && <div className="sm:col-span-2"><dt className="text-sm text-muted-foreground">Notes</dt><dd className="mt-0.5">{p.manual_reason}</dd></div>}
            </dl>
          </section>

          {(applied.length > 0 || held > 0) && (
            <section className={panel}>
              <h2 className={heading}>What it paid for</h2>
              {applied.map(({ amount, invoices: inv }) => {
                const left = Math.max(0, Number(inv.total) - Number(inv.amount_paid) - Number(inv.credited))
                return (
                  <div key={inv.id} className="mt-5 text-[15px] [&+&]:border-t [&+&]:pt-5">
                    <div className="flex items-center justify-between gap-4"><Link href={`/invoices/${inv.id}`} className={link}>{inv.invoice_no}</Link><StatusBadge status={inv.status} /></div>
                    <ul className="mt-2 divide-y">
                      {inv.invoice_lines.map((l, n) => <li key={n} className="flex justify-between gap-4 py-2.5"><span>{Number(l.qty)} × {l.description}</span><span className="shrink-0 tabular-nums">{money(l.line_total)}</span></li>)}
                    </ul>
                    <dl className="space-y-1.5 border-t pt-3">
                      <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Invoice total</dt><dd className="tabular-nums">{money(inv.total)}</dd></div>
                      <div className="flex justify-between gap-4 font-semibold"><dt>From this payment</dt><dd className="tabular-nums">{money(amount)}</dd></div>
                      <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Still to pay</dt><dd className="tabular-nums">{money(left)}</dd></div>
                    </dl>
                  </div>
                )
              })}
              {held > 0 && <p className="mt-5 flex justify-between gap-4 border-t pt-4 text-[15px] font-semibold"><span>Held as credit</span><span className="tabular-nums">{money(held)}</span></p>}
            </section>
          )}

          {p.match_status !== 'void' && me.role === 'admin' && (
            <section className={panel}>
              <h2 className={`${heading} mb-5`}>Correct a mistake</h2>
              <div className="space-y-4">
                {p.match_status !== 'unmatched' && <UnmatchForm paymentId={p.id} amount={Number(p.amount)} />}
                <ReasonForm action={voidPayment} id={p.id} button="Void payment"
                  explain="For a payment recorded by mistake (wrong amount, duplicate, never received). It is unmatched, kept for the record, and left out of every total." />
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className={panel}>
            <h2 className={heading}>What happened</h2>
            <ol className="mt-5">
              {steps.map((s, n) => (
                <li key={n} className="relative pb-6 pl-7 text-[15px] last:pb-0 before:absolute before:left-0 before:top-1.5 before:size-3 before:rounded-full before:bg-[#4A8C2A] after:absolute after:bottom-0 after:left-[5.5px] after:top-5 after:w-px after:bg-border last:after:hidden">
                  <p className="font-medium">{s.title}</p>
                  <p className="break-words text-sm text-muted-foreground">{[dateTime(s.at), s.by].filter(Boolean).join(', ')}</p>
                </li>
              ))}
            </ol>
            {receipt && <a href={`/api/receipts/${receipt.id}/pdf`} target="_blank" className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground hover:bg-[#83C957]"><Download className="size-4" /> Receipt PDF</a>}
          </section>

          {customer && (
            <section className={panel}>
              <h2 className={heading}>Customer</h2>
              <p className="mt-3 text-[15px]"><Link href={`/customers/${customer.id}`} className={link}>{customer.full_name}</Link></p>
              <p className="break-words text-[15px] text-muted-foreground">{[customer.customer_no, displayPhone(customer.phone), customer.email].filter(Boolean).join(', ')}</p>
              {(others ?? []).length > 0 && <>
                <h3 className="mt-5 text-sm font-medium text-muted-foreground">Other payments</h3>
                <ul className="mt-1 divide-y text-[15px]">
                  {others!.map((o) => <li key={o.id}><Link href={`/payments/${o.id}`} className="flex min-h-11 items-center justify-between gap-4 hover:underline"><span className="min-w-0 truncate">{date(o.received_at)} <span className="font-mono text-sm text-muted-foreground">{o.mpesa_trans_id ?? o.reference}</span></span><span className={`shrink-0 tabular-nums ${o.match_status === 'void' ? 'line-through' : ''}`}>{money(o.amount)}</span></Link></li>)}
                </ul>
              </>}
            </section>
          )}
          <Link href={`/audit?table=payments&record=${p.id}`} className="inline-flex min-h-10 items-center text-[15px] text-muted-foreground underline underline-offset-4">See every change to this record</Link>
        </aside>
      </div>
    </div>
  )
}
