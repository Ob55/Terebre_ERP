import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { FormShell } from '@/components/form-shell'
import { TakePayment, type OpenOrder } from '../take-payment'

export default async function NewPaymentPage(props: PageProps<'/payments/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const supabase = await createClient()
  const { data: open } = await supabase.from('v_invoice_balance')
    .select('id, invoice_no, customer_name, balance').in('status', ['unpaid', 'part_paid', 'overdue']).order('invoice_date', { ascending: false }).limit(500)
  const ids = (open ?? []).map((i) => i.id)
  const { data: links } = ids.length
    ? await supabase.from('invoices').select('id, sales_orders(so_no)').in('id', ids)
    : { data: [] as { id: string; sales_orders: unknown }[] }
  const soNo = new Map((links ?? []).map((l) => [l.id, (l.sales_orders as { so_no: string } | null)?.so_no ?? null]))
  const orders: OpenOrder[] = (open ?? []).map((i) => ({
    id: i.id, invoice_no: i.invoice_no, customer: i.customer_name, balance: Number(i.balance),
    label: `${soNo.get(i.id) ?? i.invoice_no} · ${i.customer_name} · ${money(i.balance)} to pay`,
  }))
  return (
    <FormShell title="Process payment" description="Choose the order, then send an M-Pesa prompt to the customer's phone or enter the code of a payment already made.">
      <TakePayment orders={orders} isAdmin={me.role === 'admin'} defaultInvoice={typeof sp.invoice === 'string' ? sp.invoice : undefined} />
    </FormShell>
  )
}
