import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export default async function QuotationsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('quotations')
    .select('id, quote_no, quote_date, valid_until, status, total, customers(full_name, customer_no)')
    .order('created_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((q) => {
    const c = q.customers as unknown as { full_name: string; customer_no: string }
    return {
      id: q.id, _href: `/quotations/${q.id}`, quote_no: q.quote_no, date: q.quote_date,
      valid_until: q.valid_until, customer: `${c.full_name} (${c.customer_no})`,
      total: q.total, status: q.status,
    }
  })
  return (
    <div>
      <PageHeader title="Quotations" description="Prepare quotes and convert accepted ones to sales orders.">
        {me.role !== 'viewer' && <Link href="/quotations/new" className={buttonVariants()}><Plus /> New quote</Link>}
      </PageHeader>
      <DataTable filename="quotations" searchPlaceholder="Search quote, customer" rows={rows} columns={[
        { key: 'quote_no', header: 'Quote' }, { key: 'date', header: 'Date', kind: 'date' },
        { key: 'customer', header: 'Customer' }, { key: 'total', header: 'Total', kind: 'money' },
        { key: 'valid_until', header: 'Valid until', kind: 'date' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
