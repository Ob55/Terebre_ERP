import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Campaigns' }

export default async function CampaignsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: campaigns } = await supabase.from('campaigns')
    .select('id, name, channel, kind, audience_size, status, scheduled_at, sent_at, sent_count, delivered_count, orders_count, orders_revenue, est_cost')
    .order('created_at', { ascending: false })

  const rows: Row[] = (campaigns ?? []).map((c) => ({
    id: c.id, _href: `/campaigns/${c.id}`,
    name: c.name, channel: c.channel, kind: c.kind,
    audience: c.audience_size,
    status: c.status,
    scheduled: c.scheduled_at,
    sent: c.sent_count,
    delivered: c.delivered_count,
    orders: c.orders_count,
    revenue: c.orders_revenue,
  }))

  return (
    <div className="space-y-6">
      <PageHeader title="Campaigns" description="Marketing and service campaigns to customer segments.">
        {me.role !== 'viewer' && (
          <Link href="/campaigns/new" className={buttonVariants()}><Plus /> New campaign</Link>
        )}
      </PageHeader>
      <DataTable filename="campaigns" searchPlaceholder="Search campaigns" rows={rows} columns={[
        { key: 'name', header: 'Name' },
        { key: 'channel', header: 'Channel' },
        { key: 'kind', header: 'Type' },
        { key: 'audience', header: 'Audience', kind: 'number' },
        { key: 'status', header: 'Status', kind: 'status' },
        { key: 'scheduled', header: 'Scheduled', kind: 'date' },
        { key: 'sent', header: 'Sent', kind: 'number' },
        { key: 'delivered', header: 'Delivered', kind: 'number' },
        { key: 'orders', header: 'Orders', kind: 'number' },
        { key: 'revenue', header: 'Revenue', kind: 'money' },
      ]} />
    </div>
  )
}
