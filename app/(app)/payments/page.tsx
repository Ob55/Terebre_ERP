import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { ProcessPaymentButton } from '@/components/process-payment'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { cn } from '@/lib/utils'

export default async function PaymentsPage(props: PageProps<'/payments'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'unmatched' ? 'unmatched' : 'all'
  const supabase = await createClient()
  let q = supabase.from('payments')
    .select('id, received_at, source, method, mpesa_trans_id, reference, payer_name, amount, bill_ref, match_status, customers(full_name, customer_no), invoices(invoice_no)')
    .order('received_at', { ascending: false }).limit(500)
  if (tab === 'unmatched') q = q.eq('match_status', 'unmatched')
  const [{ data }, { count: unmatched }] = await Promise.all([
    q,
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('match_status', 'unmatched'),
  ])
  const rows: Row[] = (data ?? []).map((p) => {
    const c = p.customers as unknown as { full_name: string; customer_no: string } | null
    const inv = p.invoices as unknown as { invoice_no: string } | null
    return {
      id: p.id, _href: `/payments/${p.id}`, code: p.mpesa_trans_id ?? p.reference ?? '—', received: p.received_at,
      via: p.source === 'mpesa' ? 'M-Pesa (auto)' : p.method === 'mpesa' ? 'M-Pesa (manual)' : p.method,
      payer: p.payer_name, bill_ref: p.bill_ref, customer: c ? `${c.full_name} (${c.customer_no})` : '',
      invoice: inv?.invoice_no ?? '', amount: p.amount, status: p.match_status,
    }
  })
  return (
    <div>
      <PageHeader title="Payments" description="M-Pesa paybill payments post and match themselves. Staff handle the exceptions.">
        {me.role !== 'viewer' && <ProcessPaymentButton isAdmin={me.role === 'admin'} />}
      </PageHeader>
      <nav className="mb-4 flex gap-1">
        <Link href="/payments" className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', tab === 'all' ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>All</Link>
        <Link href="/payments?tab=unmatched" className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', tab === 'unmatched' ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
          Unmatched {unmatched ? <span className="ml-1 rounded-full bg-destructive px-1.5 text-xs text-white">{unmatched}</span> : null}
        </Link>
      </nav>
      {tab === 'unmatched' && (
        <p className="mb-3 text-sm text-muted-foreground">
          SOP: clear this queue daily by 10am. Use the payer name, amount and the account number they typed. Anything unidentified after 3 days goes to Admin.
        </p>
      )}
      <DataTable filename={`payments-${tab}`} searchPlaceholder="Search code, payer, reference or customer" rows={rows}
        empty={tab === 'unmatched' ? 'Nothing to match. All payments are reconciled.' : 'No payments yet.'}
        columns={[
          { key: 'code', header: 'Code / ref' }, { key: 'received', header: 'Received', kind: 'date' }, { key: 'via', header: 'Via' },
          { key: 'payer', header: 'Payer' }, { key: 'bill_ref', header: 'Account typed' }, { key: 'customer', header: 'Customer' },
          { key: 'invoice', header: 'Invoice' }, { key: 'amount', header: 'Amount', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' },
        ]} />
    </div>
  )
}
