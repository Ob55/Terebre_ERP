import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { loadInvoice } from '@/lib/data/invoice'
import { date, dateTime, money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AdminActions, SendButton, StkForm } from './invoice-actions'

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
    supabase.from('stk_requests').select('phone, amount, status, result_desc, mpesa_receipt, created_at').eq('invoice_id', id).order('created_at', { ascending: false }),
  ])
  const canWrite = me.role !== 'viewer'

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title={`Invoice ${i.invoice_no}`} description={`${c.full_name} · ${c.customer_no}`}>
        <StatusBadge status={i.status} className="text-sm" />
        {canWrite && doc.balance > 0 && <Link href={`/payments/new?invoice=${i.id}`} className="text-sm underline">Record payment</Link>}
      </PageHeader>

      {sp.new && (
        <div role="status" className="rounded-lg border border-primary bg-accent p-4 text-sm space-y-1">
          <p className="font-medium">Invoice issued.</p>
          {typeof sp.sent === 'string' && <p>{sp.sent}</p>}
          <p>Tell the customer: Paybill <strong>{st.paybill_no ?? '—'}</strong>, Account No. <strong>{i.invoice_no}</strong>, amount <strong>{money(doc.balance)}</strong>.</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        {[
          ['Total', money(i.total)],
          ['Paid', money(i.amount_paid)],
          ['Balance', money(doc.balance)],
          ['Due', date(i.due_date)],
        ].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-5"><p className="text-sm text-muted-foreground">{k}</p><p className="text-xl font-semibold tabular-nums">{v}</p></CardContent></Card>
        ))}
      </div>

      {canWrite && i.status !== 'void' && (
        <Card><CardContent className="space-y-4 pt-6">
          <SendButton invoiceId={i.id} sent={!!i.sent_at} />
          {doc.balance > 0 && <StkForm invoiceId={i.id} phone={c.phone} balance={doc.balance} />}
          {(prompts ?? []).length > 0 && (
            <ul className="space-y-1 text-xs text-muted-foreground">
              {(prompts ?? []).map((pr, k) => (
                <li key={k}>M-Pesa prompt {dateTime(pr.created_at)} to {displayPhone(pr.phone)} for {money(pr.amount)}: <StatusBadge status={pr.status} />{pr.mpesa_receipt ? ` ${pr.mpesa_receipt}` : ''}{pr.result_desc && pr.status !== 'success' ? ` (${pr.result_desc})` : ''}</li>
              ))}
            </ul>
          )}
        </CardContent></Card>
      )}
      {i.status === 'void' && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">Voided {dateTime(i.voided_at)}: {i.void_reason}</div>
      )}
      {i.status_override_reason && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">Status set by Admin: {i.status_override_reason}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Price</TableHead><TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {doc.lines.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.description}</TableCell>
                    <TableCell className="text-right">{Number(l.qty)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(l.unit_price)}</TableCell>
                    <TableCell className="text-right tabular-nums">{Number(l.discount) ? money(l.discount) : ''}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="ml-auto mt-3 w-64 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums">{money(i.subtotal)}</span></div>
              {Number(i.discount) > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span className="tabular-nums">−{money(i.discount)}</span></div>}
              <div className="flex justify-between font-semibold"><span>Total</span><span className="tabular-nums">{money(i.total)}</span></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div><p className="text-muted-foreground">Customer</p><Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link><p>{displayPhone(c.phone)}{c.email ? ` · ${c.email}` : ''}</p></div>
            <div><p className="text-muted-foreground">Invoice date</p><p>{date(i.invoice_date)}</p></div>
            {i.so_id && doc.so && <div><p className="text-muted-foreground">Sales order</p><Link href={`/sales-orders/${i.so_id}`} className="hover:underline">{doc.so.so_no}</Link></div>}
            <div className="rounded-lg border border-primary bg-accent/50 p-3">
              <p className="font-medium">M-Pesa</p>
              <p>Paybill <strong>{st.paybill_no ?? 'not set'}</strong></p>
              <p>Account No. <strong>{i.invoice_no}</strong></p>
            </div>
            <div><p className="text-muted-foreground">Sent</p><p>{i.sent_at ? dateTime(i.sent_at) : 'Not yet'}</p></div>
            {i.is_manual && <div><p className="text-muted-foreground">Manual entry</p><p>{i.manual_reason}</p></div>}
            <Link href={`/audit?table=invoices&record=${i.id}`} className="block text-xs underline">History</Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Payments and credits</CardTitle></CardHeader>
        <CardContent>
          {!(allocations?.length || credits?.length || cns?.length) ? <p className="text-sm text-muted-foreground">Nothing received yet.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {(allocations ?? []).map((a, k) => {
                  const p = a.payments as unknown as { mpesa_trans_id: string | null; reference: string | null; method: string; received_at: string }
                  return <TableRow key={`a${k}`}><TableCell>{date(p.received_at)}</TableCell><TableCell>Payment ({p.method})</TableCell><TableCell>{p.mpesa_trans_id ?? p.reference}</TableCell><TableCell className="text-right tabular-nums">{money(a.amount)}</TableCell></TableRow>
                })}
                {(credits ?? []).map((cr, k) => (
                  <TableRow key={`c${k}`}><TableCell>{date(cr.created_at)}</TableCell><TableCell>Customer credit</TableCell><TableCell>{cr.note}</TableCell><TableCell className="text-right tabular-nums">{money(-Number(cr.amount))}</TableCell></TableRow>
                ))}
                {(cns ?? []).map((n) => (
                  <TableRow key={n.cn_no}><TableCell>{date(n.txn_date)}</TableCell><TableCell>Credit note</TableCell><TableCell>{n.cn_no}: {n.reason}</TableCell><TableCell className="text-right tabular-nums">{money(n.amount)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {me.role === 'admin' && i.status !== 'void' && (
        <Card>
          <CardHeader><CardTitle>Admin corrections</CardTitle></CardHeader>
          <CardContent>
            <AdminActions invoiceId={i.id} status={i.status} balance={doc.balance} paid={Number(i.amount_paid)} creditable={Number(i.total) - Number(i.credited)} overridden={!!i.status_override_reason} />
          </CardContent>
        </Card>
      )}

      {(messages ?? []).length > 0 && (
        <Card>
          <CardHeader><CardTitle>Messages to customer</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {(messages ?? []).map((m, k) => (
                <li key={k} className="flex flex-wrap gap-2">
                  <span className="w-36 text-muted-foreground">{dateTime(m.created_at)}</span>
                  <span className="uppercase w-12">{m.channel}</span>
                  <span>{m.channel === 'sms' ? displayPhone(m.to_address) : m.to_address}</span>
                  <StatusBadge status={m.status} />
                  {m.error && <span className="text-destructive">{m.error}</span>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
