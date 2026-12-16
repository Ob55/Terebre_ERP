import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { RecordPaymentForm } from '../record-form'

export default async function NewPaymentPage(props: PageProps<'/payments/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const { data } = await (await createClient()).from('v_invoice_balance')
    .select('id, invoice_no, customer_name, balance').in('status', ['unpaid', 'part_paid', 'overdue']).order('invoice_date')
  return (
    <div className="max-w-3xl">
      <PageHeader title="Record a payment" description="For paybill payments entered by hand, bank transfers and Admin-approved exceptions." />
      <Card><CardContent className="pt-6">
        <RecordPaymentForm isAdmin={me.role === 'admin'} defaultInvoice={typeof sp.invoice === 'string' ? sp.invoice : undefined}
          invoices={(data ?? []).map((i) => ({ id: i.id, invoice_no: i.invoice_no, customer: i.customer_name, balance: Number(i.balance) }))} />
      </CardContent></Card>
    </div>
  )
}
