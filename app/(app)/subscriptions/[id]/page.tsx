import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { SubscriptionActions } from './subscription-actions'

export default async function SubscriptionPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: sub } = await supabase.from('subscriptions')
    .select('*, customers(full_name, customer_no), products(name, sku, price)')
    .eq('id', id).maybeSingle()
  if (!sub) notFound()
  const cust = sub.customers as unknown as { full_name: string; customer_no: string }
  const prod = sub.products as unknown as { name: string; sku: string; price: number }
  const canWrite = me.role !== 'viewer'
  return (
    <div className="space-y-6">
      <PageHeader title={`Subscription: ${prod.name}`} description={`${cust.full_name} (${cust.customer_no})`}>
        <StatusBadge status={sub.status} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Product', `${prod.name} (${prod.sku})`],
          ['Quantity', `${sub.qty} every ${sub.interval_days} days`],
          ['Next due', date(sub.next_due)],
          ['Unit price', money(prod.price)],
        ].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-lg font-semibold">{v}</p></CardContent></Card>
        ))}
      </div>
      {sub.paused_at && <p className="text-sm text-muted-foreground">Paused on {date(sub.paused_at)}</p>}
      {sub.cancelled_at && <p className="text-sm text-muted-foreground">Cancelled on {date(sub.cancelled_at)}</p>}
      {canWrite && sub.status !== 'cancelled' && <SubscriptionActions id={sub.id} status={sub.status} />}
    </div>
  )
}
