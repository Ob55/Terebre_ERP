import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { ProcessPaymentButton } from '@/components/process-payment'
import { createClient } from '@/lib/supabase/server'
import { loadInvoice } from '@/lib/data/invoice'
import { date, dateTime, money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { StatusBadge } from '@/components/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AdminActions, SendButton } from './invoice-actions'
import { StkPrompt, type Prompt } from '@/components/stk-prompt'
import { CustomerPanel, Facts, HistoryLink, Notice, Panel, RecordHero, Split, Sums, Timeline, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

type Paid = { id: string; mpesa_trans_id: string | null; reference: string | null; method: string; received_at: string }
const refOf = (p: unknown) => (p as Paid).mpesa_trans_id ?? (p as Paid).reference ?? ''

export default async function InvoicePage(props: PageProps<'/invoices/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const sp = await props.searchParams
  const supabase = await createClient()
  const doc = await loadInvoice(supabase, id)
  if (!doc) notFound()
  const { invoice: i, customer: c, settings: st } = doc

  const [{ data: allocations }, { data: credits }, { data: cns }, { data: messages }, { data: prompts }] = await Promise.all([
    supabase.from('payment_allocations').select('amount, created_at, payments(id, mpesa_trans_id, reference, method, received_at)').eq('invoice_id', id),
    supabase.from('customer_credits').select('amount, created_at, note').eq('invoice_id', id),
    supabase.from('credit_notes').select('cn_no, amount, reason, txn_date').eq('invoice_id', id),
    supabase.from('notification_outbox').select('channel, to_address, status, created_at, error').eq('related_id', id).order('created_at', { ascending: false }),
    supabase.from('stk_requests').select('id, phone, amount, status, result_desc, mpesa_receipt, created_at').eq('invoice_id', id).order('created_at', { ascending: false }).limit(10),
  ])
  const canWrite = me.role !== 'viewer'

  const received = Number(i.amount_paid), credited = Number(i.credited), isVoid = i.status === 'void'

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/invoices', label: 'Invoices' }} label={`Invoice ${i.invoice_no}`} title={c.full_name} status={i.status}
        meta={[c.customer_no, `issued ${date(i.invoice_date)}`, `due ${date(i.due_date)}`]}
        amountLabel={isVoid ? 'Voided' : doc.balance > 0 ? 'Still to pay' : 'Paid in full'} amount={money(doc.balance > 0 && !isVoid ? doc.balance : i.total)} struck={isVoid} />

      {sp.new && (
        <Notice>
          <p className="font-medium">Invoice issued.</p>
          {typeof sp.sent === 'string' && <p>{sp.sent}</p>}
          <p>Tell the customer: Paybill <strong>{st.paybill_no ?? '—'}</strong>, Account No. <strong>{i.invoice_no}</strong>, amount <strong>{money(doc.balance)}</strong>.</p>
        </Notice>
      )}
      {isVoid && <Notice tone="bad">Voided {dateTime(i.voided_at)}: {i.void_reason}</Notice>}
      {i.status_override_reason && <Notice tone="warn">Status set by Admin: {i.status_override_reason}</Notice>}

      <Split aside={<>
        {canWrite && !isVoid && (
          <Panel title={doc.balance > 0 ? 'Collect payment' : 'Send to customer'}>
            <div className="space-y-5">
              {doc.balance > 0 && <ProcessPaymentButton invoiceId={i.id} isAdmin={me.role === 'admin'} className="h-11 w-full text-[15px]" />}
              {doc.balance > 0 && (
                <dl className="grid grid-cols-2 gap-4 rounded-xl bg-accent p-4">
                  <div><dt className="text-sm text-muted-foreground">M-Pesa Paybill</dt><dd className="text-lg font-semibold tabular-nums">{st.paybill_no ?? 'not set'}</dd></div>
                  <div><dt className="text-sm text-muted-foreground">Account No.</dt><dd className="break-words text-lg font-semibold">{i.invoice_no}</dd></div>
                </dl>
              )}
              {(doc.balance > 0 || (prompts ?? []).length > 0) && <StkPrompt invoiceId={i.id} phone={c.phone} owed={doc.balance} prompts={(prompts ?? []) as Prompt[]} />}
              <SendButton invoiceId={i.id} sent={!!i.sent_at} />
            </div>
          </Panel>
        )}
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no, displayPhone(c.phone), c.email, c.location]} />
        <Panel title="What happened">
          <Timeline steps={[
            { at: i.created_at, title: 'Invoice issued', by: doc.so?.so_no && `Order ${doc.so.so_no}` },
            i.sent_at && { at: i.sent_at, title: 'Sent to the customer' },
            ...(allocations ?? []).map((a) => ({ at: a.created_at, title: `${money(a.amount)} paid`, by: refOf(a.payments) })),
            ...(credits ?? []).map((cr) => ({ at: cr.created_at, title: `${money(-Number(cr.amount))} of customer credit used`, by: cr.note })),
            i.voided_at && { at: i.voided_at, title: 'Invoice voided', by: i.void_reason },
          ]} />
        </Panel>
        <HistoryLink table="invoices" id={i.id} />
      </>}>
        <Panel title="Items">
          <Table>
            <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Price</TableHead><TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <PagedBody>
              {doc.lines.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                  <TableCell className="text-right">{Number(l.qty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.unit_price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{Number(l.discount) ? money(l.discount) : ''}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                </TableRow>
              ))}
            </PagedBody>
          </Table>
          <Sums rows={[
            { label: 'Subtotal', value: money(i.subtotal) },
            Number(i.discount) > 0 && { label: 'Discount', value: `−${money(i.discount)}` },
            { label: 'Total', value: money(i.total), bold: true },
            { label: 'Paid', value: money(received) },
            credited > 0 && { label: 'Credited', value: money(credited) },
            !isVoid && { label: 'Still to pay', value: money(doc.balance), bold: true },
          ]} />
        </Panel>

        <Panel title="Payments and credits">
          {!(allocations?.length || credits?.length || cns?.length) ? <p className="text-muted-foreground">Nothing received yet.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {(allocations ?? []).map((a, k) => {
                  const p = a.payments as unknown as Paid
                  return <TableRow key={`a${k}`}><TableCell>{date(p.received_at)}</TableCell><TableCell>Payment ({p.method === 'mpesa' ? 'M-Pesa' : p.method})</TableCell><TableCell><Link href={`/payments/${p.id}`} className={recordLink}>{refOf(p) || 'View payment'}</Link></TableCell><TableCell className="text-right tabular-nums">{money(a.amount)}</TableCell></TableRow>
                })}
                {(credits ?? []).map((cr, k) => (
                  <TableRow key={`c${k}`}><TableCell>{date(cr.created_at)}</TableCell><TableCell>Customer credit</TableCell><TableCell className="whitespace-normal">{cr.note}</TableCell><TableCell className="text-right tabular-nums">{money(-Number(cr.amount))}</TableCell></TableRow>
                ))}
                {(cns ?? []).map((n) => (
                  <TableRow key={n.cn_no}><TableCell>{date(n.txn_date)}</TableCell><TableCell>Credit note</TableCell><TableCell className="whitespace-normal">{n.cn_no}: {n.reason}</TableCell><TableCell className="text-right tabular-nums">{money(n.amount)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <Panel title="Invoice details">
          <Facts wide items={[
            ['Invoice date', date(i.invoice_date)], ['Due', date(i.due_date)], ['Sent', i.sent_at ? dateTime(i.sent_at) : 'Not yet'],
            ['Sales order', i.so_id && doc.so && <Link href={`/sales-orders/${i.so_id}`} className={recordLink}>{doc.so.so_no}</Link>],
            ['M-Pesa', `Paybill ${st.paybill_no ?? 'not set'}, account ${i.invoice_no}`], ['Order notes', doc.so?.notes], ['Manual entry', i.is_manual && i.manual_reason],
          ]} />
        </Panel>

        {(messages ?? []).length > 0 && (
          <Panel title="Messages to customer">
            <ul className="divide-y">
              {(messages ?? []).map((m, k) => (
                <li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <span className="w-44 text-muted-foreground">{dateTime(m.created_at)}</span>
                  <span className="w-12 uppercase">{m.channel}</span>
                  <span className="min-w-0 flex-1 break-words">{m.channel === 'sms' ? displayPhone(m.to_address) : m.to_address}</span>
                  <StatusBadge status={m.status} />
                  {m.error && <span className="w-full text-destructive">{m.error}</span>}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {me.role === 'admin' && !isVoid && (
          <Panel title="Admin corrections">
            <AdminActions invoiceId={i.id} status={i.status} balance={doc.balance} paid={received} creditable={Number(i.total) - credited} overridden={!!i.status_override_reason} />
          </Panel>
        )}
      </Split>
    </div>
  )
}
