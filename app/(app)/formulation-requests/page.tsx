import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Formulation Requests' }

export default async function FormulationRequestsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('formulation_requests')
    .select('id, request_no, created_at, status, description, customers(full_name, customer_no)')
    .order('created_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((r) => {
    const c = r.customers as unknown as { full_name: string; customer_no: string }
    return {
      id: r.id, _href: `/formulation-requests/${r.id}`,
      request_no: r.request_no, date: r.created_at,
      customer: `${c.full_name} (${c.customer_no})`,
      description: (r.description ?? '').slice(0, 60) + ((r.description ?? '').length > 60 ? '…' : ''),
      status: r.status,
    }
  })
  return (
    <div>
      <PageHeader title="Formulation requests" description="Custom formulation requests from customers for Dr Githae.">
        {me.role !== 'viewer' && <Link href="/formulation-requests/new" className={buttonVariants()}><Plus /> New request</Link>}
      </PageHeader>
      <DataTable filename="formulation-requests" searchPlaceholder="Search request, customer" rows={rows} columns={[
        { key: 'request_no', header: 'Request' }, { key: 'date', header: 'Date', kind: 'date' },
        { key: 'customer', header: 'Customer' }, { key: 'description', header: 'Description' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
