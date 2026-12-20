import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NewSubscriptionForm } from './new-subscription-form'

export default async function SubscriptionsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const [{ data }, { data: customers }, { data: products }] = await Promise.all([
    supabase.from('subscriptions')
      .select('id, qty, interval_days, next_due, status, customers(full_name, customer_no), products(name)')
      .order('next_due'),
    supabase.from('customers').select('id, full_name, customer_no').order('full_name'),
    supabase.from('products').select('id, name, sku').eq('active', true).order('name'),
  ])
  const canWrite = me.role !== 'viewer'
  const rows: Row[] = (data ?? []).map((s) => {
    const c = s.customers as unknown as { full_name: string; customer_no: string }
    const p = s.products as unknown as { name: string }
    return {
      id: s.id, _href: `/subscriptions/${s.id}`, customer: `${c.full_name} (${c.customer_no})`,
      product: p?.name ?? '', qty: s.qty, interval: `${s.interval_days} days`,
      next_due: s.next_due, status: s.status,
    }
  })
  return (
    <div className="space-y-6">
      <PageHeader title="Subscriptions" description="Recurring orders with auto-invoice on due date." />
      {canWrite && (
        <Card>
          <CardHeader><CardTitle>New subscription</CardTitle></CardHeader>
          <CardContent><NewSubscriptionForm customers={customers ?? []} products={products ?? []} /></CardContent>
        </Card>
      )}
      <DataTable filename="subscriptions" searchPlaceholder="Search subscription" rows={rows} columns={[
        { key: 'customer', header: 'Customer' }, { key: 'product', header: 'Product' },
        { key: 'qty', header: 'Qty', kind: 'number' }, { key: 'interval', header: 'Interval' },
        { key: 'next_due', header: 'Next due', kind: 'date' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
