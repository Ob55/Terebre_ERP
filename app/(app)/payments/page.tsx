import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { ProcessPaymentButton } from '@/components/process-payment'
import { createClient } from '@/lib/supabase/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { cn } from '@/lib/utils'
import { ConfirmCodes, type PendingCode } from './confirm-codes'

type Payment = {
  id: string; received_at: string; source: string; method: string; mpesa_trans_id: string | null; reference: string | null
  payer_name: string | null; amount: number; bill_ref: string | null; match_status: string
  customers: { full_name: string; customer_no: string } | null
  invoices: { invoice_no: string; sales_orders: { so_no: string; source: string } | null } | null
}

export default async function PaymentsPage(props: PageProps<'/payments'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'unmatched' || sp.tab === 'website' || sp.tab === 'confirm' ? sp.tab : 'all'
  const supabase = await createClient()
  // A website payment is an M-Pesa payment on the invoice of an online order.
  const web = tab === 'website' ? '!inner' : ''
  let q = supabase.from('payments')
    .select(`id, received_at, source, method, mpesa_trans_id, reference, payer_name, amount, bill_ref, match_status, customers(full_name, customer_no), invoices${web}(invoice_no, sales_orders${web}(so_no, source))`)
    .order('received_at', { ascending: false }).limit(500)
  if (tab === 'unmatched') q = q.eq('match_status', 'unmatched')
  if (tab === 'website') q = q.eq('method', 'mpesa').eq('invoices.sales_orders.source', 'web')
  const [{ data, error }, { count: unmatched }, { data: codes }, { data: st }] = await Promise.all([
    q,
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('match_status', 'unmatched'),
    supabase.from('payment_codes').select('id, code, payer_name, phone, amount, created_at, sales_orders(id, so_no)').eq('status', 'pending').order('created_at'),
    supabase.from('settings').select('paybill_no').eq('id', 1).single(),
  ])
  const pending = (codes ?? []) as unknown as PendingCode[]
  const waiting = { unmatched: unmatched ?? 0, confirm: pending.length } as Record<string, number>
  if (error) throw new Error(error.message)
  const rows: Row[] = ((data ?? []) as unknown as Payment[]).map((p) => {
    const c = p.customers, inv = p.invoices
    return {
      id: p.id, _href: `/payments/${p.id}`, code: p.mpesa_trans_id ?? p.reference ?? '—', received: p.received_at,
      via: p.method === 'mpesa' && inv?.sales_orders?.source === 'web' ? 'Website payment' : p.source === 'mpesa' ? 'M-Pesa (auto)' : p.method === 'mpesa' ? 'M-Pesa (manual)' : p.method[0].toUpperCase() + p.method.slice(1),
      payer: p.payer_name ?? c?.full_name ?? '', // M-Pesa's name for the payer; until it arrives, the customer's
      bill_ref: p.bill_ref, customer: c ? `${c.full_name} (${c.customer_no})` : '',
      invoice: inv?.invoice_no ?? '', order: inv?.sales_orders?.so_no ?? '', amount: p.amount, status: p.match_status,
    }
  })
  return (
    <div>
      <AutoRefresh />
      <PageHeader title="Payments" description="M-Pesa paybill payments post and match themselves. Staff handle the exceptions.">
        {me.role !== 'viewer' && <ProcessPaymentButton isAdmin={me.role === 'admin'} />}
      </PageHeader>
      <nav className="mb-4 flex gap-1">
        {([['all', 'All', '/payments'], ['website', 'Website payments', '/payments?tab=website'], ['confirm', 'To confirm', '/payments?tab=confirm'], ['unmatched', 'Unmatched', '/payments?tab=unmatched']] as const).map(([key, label, href]) => (
          <Link key={key} href={href} className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', tab === key ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
            {label} {waiting[key] ? <span className="ml-1 rounded-full bg-destructive px-1.5 text-xs text-white">{waiting[key]}</span> : null}
          </Link>
        ))}
      </nav>
      {tab === 'unmatched' && (
        <p className="mb-3 text-sm text-muted-foreground">
          SOP: clear this queue daily by 10am. Use the payer name, amount and the account number they typed. Anything unidentified after 3 days goes to Admin.
        </p>
      )}
      {tab === 'confirm' ? <ConfirmCodes codes={pending} paybill={st?.paybill_no ?? null} canDecide={me.role !== 'viewer'} /> : <DataTable filename={`payments-${tab}`} searchPlaceholder="Search code, payer, reference or customer" rows={rows}
        empty={tab === 'unmatched' ? 'Nothing to match. All payments are reconciled.' : tab === 'website' ? 'No website payments yet.' : 'No payments yet.'}
        columns={[
          { key: 'code', header: 'Code / ref' }, { key: 'received', header: 'Received', kind: 'date' }, { key: 'via', header: 'Via' },
          { key: 'payer', header: 'Payer' }, { key: 'bill_ref', header: 'Account typed' }, { key: 'customer', header: 'Customer' },
          { key: 'invoice', header: 'Invoice' },
          ...(tab === 'website' ? [{ key: 'order', header: 'Order' }] : []), { key: 'amount', header: 'Amount', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' },
        ]} />}
    </div>
  )
}
