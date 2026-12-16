import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'

export default async function CreditNotesPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('credit_notes')
    .select('id, cn_no, txn_date, amount, reason, invoice_id, invoices(invoice_no), customers(full_name, customer_no)')
    .order('created_at', { ascending: false })
  const rows: Row[] = (data ?? []).map((n) => {
    const c = n.customers as unknown as { full_name: string; customer_no: string }
    const inv = n.invoices as unknown as { invoice_no: string }
    return {
      id: n.id, _href: `/invoices/${n.invoice_id}`, cn_no: n.cn_no, date: n.txn_date, invoice: inv.invoice_no,
      customer: `${c.full_name} (${c.customer_no})`, reason: n.reason, amount: n.amount,
    }
  })
  return (
    <div>
      <PageHeader title="Credit notes" description="Issued by Admin from an invoice, for returns and price corrections after payment." />
      <DataTable filename="credit-notes" rows={rows} empty="No credit notes yet." columns={[
        { key: 'cn_no', header: 'Credit note' }, { key: 'date', header: 'Date', kind: 'date' }, { key: 'invoice', header: 'Invoice' },
        { key: 'customer', header: 'Customer' }, { key: 'reason', header: 'Reason' }, { key: 'amount', header: 'Amount', kind: 'money' },
      ]} />
    </div>
  )
}
