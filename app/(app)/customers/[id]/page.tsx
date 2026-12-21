import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CustomerForm, type Customer } from '../customer-form'
import { StatementForm } from './statement-form'
import { StkPrompt, type Prompt } from '@/components/stk-prompt'
import { ActivityForm } from './activity-form'
import { Phone, MapPin, MessageSquare, Mail, StickyNote, CalendarClock } from 'lucide-react'

export default async function CustomerPage(props: PageProps<'/customers/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const sp = await props.searchParams
  const supabase = await createClient()
  const [{ data: c }, { data: bal }, { data: invoices }, { data: payments }, { data: mixes }, { data: prompts }, { data: activities }] = await Promise.all([
    supabase.from('customers').select('id, customer_no, full_name, phone, email, location, type, notes, tier, loyalty_points, wellness_score, active, txn_date, source, date_of_birth, gender, county, town, contact_channel, introducer_type, introducer_name, introducer_phone').eq('id', id).maybeSingle(),
    supabase.from('v_customer_balance').select('balance, overdue, credit_available').eq('customer_id', id).maybeSingle(),
    supabase.from('v_invoice_balance').select('id, invoice_no, invoice_date, due_date, total, balance, status').eq('customer_id', id).order('invoice_date', { ascending: false }),
    supabase.from('payments').select('id, received_at, amount, method, mpesa_trans_id, reference, match_status').eq('customer_id', id).order('received_at', { ascending: false }),
    supabase.from('custom_mixes').select('id, name, default_price').eq('customer_id', id).order('name'),
    // Prompts for the whole balance (invoice prompts show on their invoice)
    supabase.from('stk_requests').select('id, phone, amount, status, result_desc, mpesa_receipt, created_at')
      .eq('customer_id', id).is('invoice_id', null).order('created_at', { ascending: false }).limit(10),
    supabase.from('crm_activities').select('id, activity_type, subject, body, outcome, follow_up_date, follow_up_done, created_at')
      .eq('customer_id', id).order('created_at', { ascending: false }).limit(20),
  ])
  if (!c) notFound()
  const canWrite = me.role !== 'viewer'
  const credit = Number(bal?.credit_available ?? 0)

  return (
    <div className="space-y-6">
      <PageHeader title={c.full_name} description={`${c.customer_no} · ${displayPhone(c.phone)}${c.location ? ` · ${c.location}` : ''}`}>
        {!c.active && <StatusBadge status="inactive" />}
        {canWrite && c.active && <Link href={`/sales-orders/new?customer=${c.id}`} className={buttonVariants()}><Plus /> New sales order</Link>}
      </PageHeader>

      {sp.created && (
        <div role="status" className="rounded-lg border border-primary bg-accent p-4 text-sm">
          Account created. Tell the customer their number: <strong className="text-base">{c.customer_no}</strong>.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Balance owed</p><p className="text-2xl font-semibold tabular-nums">{money(bal?.balance)}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Overdue</p><p className={`text-2xl font-semibold tabular-nums ${Number(bal?.overdue) > 0 ? 'text-destructive' : ''}`}>{money(bal?.overdue)}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Credit available</p><p className="text-2xl font-semibold tabular-nums">{money(credit)}</p>{credit > 0 && <p className="text-xs text-muted-foreground">Applied to the next invoice automatically.</p>}</CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Tier</p><p className="text-2xl font-semibold capitalize">{c.tier ?? 'Bronze'}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Loyalty points</p><p className="text-2xl font-semibold tabular-nums">{Number(c.loyalty_points ?? 0).toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Wellness</p><p className="text-2xl font-semibold tabular-nums">{c.wellness_score ?? '-'}</p>{c.wellness_score != null && <Link href={`/health/${c.id}`} className="text-xs text-primary hover:underline">View profile</Link>}</CardContent></Card>
      </div>

      {canWrite && (Number(bal?.balance) > 0 || (prompts ?? []).length > 0) && (
        <Card>
          <CardHeader><CardTitle>Ask for payment by M-Pesa</CardTitle></CardHeader>
          <CardContent>
            <StkPrompt customerId={c.id} phone={c.phone} owed={Number(bal?.balance ?? 0)} prompts={(prompts ?? []) as Prompt[]} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
        <CardContent>
          {(invoices ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No invoices yet.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Date</TableHead><TableHead>Due</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
              <TableBody>
                {(invoices ?? []).map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-medium"><Link href={`/invoices/${i.id}`} className="hover:underline">{i.invoice_no}</Link></TableCell>
                    <TableCell>{date(i.invoice_date)}</TableCell><TableCell>{date(i.due_date)}</TableCell>
                    <TableCell><StatusBadge status={i.status} /></TableCell>
                    <TableCell className="text-right tabular-nums">{money(i.total)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(i.balance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
          <CardContent>
            {(payments ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Reference</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(payments ?? []).map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{date(p.received_at)}</TableCell>
                      <TableCell>{p.mpesa_trans_id ?? p.reference ?? p.method}</TableCell>
                      <TableCell><StatusBadge status={p.match_status} /></TableCell>
                      <TableCell className="text-right tabular-nums">{money(p.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Custom mixes</CardTitle>
            {canWrite && <Link href={`/custom-mixes/new?customer=${c.id}`} className="text-sm underline">New mix</Link>}
          </CardHeader>
          <CardContent>
            {(mixes ?? []).length === 0 ? <p className="text-sm text-muted-foreground">None made for this customer.</p> : (
              <ul className="space-y-1 text-sm">
                {(mixes ?? []).map((m) => (
                  <li key={m.id} className="flex justify-between">
                    <Link href={`/custom-mixes/${m.id}`} className="hover:underline">{m.name}</Link>
                    <span className="tabular-nums text-muted-foreground">{m.default_price ? money(m.default_price) : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Activity log</CardTitle></CardHeader>
        <CardContent>
          {canWrite && <ActivityForm customerId={c.id} />}
          {(activities ?? []).length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No recorded interactions yet.</p> : (
            <div className="mt-4 space-y-3">
              {(activities ?? []).map((a) => {
                const icons: Record<string, typeof Phone> = { call: Phone, visit: MapPin, sms: MessageSquare, whatsapp: MessageSquare, email: Mail, follow_up: CalendarClock }
                const Icon = icons[a.activity_type] ?? StickyNote
                return (
                  <div key={a.id} className="flex gap-3 border-b pb-3 last:border-0">
                    <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-muted"><Icon className="size-4 text-muted-foreground" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{a.subject}</p>
                      {a.body && <p className="mt-0.5 text-sm text-muted-foreground">{a.body}</p>}
                      {a.outcome && <p className="mt-0.5 text-xs"><span className="text-muted-foreground">Outcome:</span> {a.outcome}</p>}
                      <div className="mt-1 flex gap-3 text-xs text-muted-foreground">
                        <span className="capitalize">{a.activity_type.replace('_', ' ')}</span>
                        <span>{date(a.created_at)}</span>
                        {a.follow_up_date && <span className={a.follow_up_done ? 'line-through' : 'text-orange-600'}>Follow-up: {date(a.follow_up_date)}</span>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Statement</CardTitle></CardHeader>
        <CardContent><StatementForm customerId={c.id} canSend={canWrite} startDate={c.txn_date} /></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Account details</CardTitle></CardHeader>
        <CardContent><CustomerForm customer={c as Customer} canEdit={canWrite} /></CardContent>
      </Card>
    </div>
  )
}
