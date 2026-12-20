import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CampaignForm } from '../campaign-form'
import { CampaignActions } from './campaign-actions'

export default async function CampaignDetailPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: c }, { data: offers }] = await Promise.all([
    supabase.from('campaigns').select('*').eq('id', id).maybeSingle(),
    supabase.from('offers').select('id, code, name').eq('active', true).order('code'),
  ])
  if (!c) notFound()

  const canWrite = me.role !== 'viewer'
  const editable = canWrite && ['draft', 'pending_approval'].includes(c.status)

  return (
    <div className="space-y-6">
      <PageHeader title={c.name} description={`${c.channel} · ${c.kind}`}>
        <StatusBadge status={c.status} />
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Audience</p><p className="text-2xl font-semibold tabular-nums">{c.audience_size}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Sent</p><p className="text-2xl font-semibold tabular-nums">{c.sent_count}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Delivered</p><p className="text-2xl font-semibold tabular-nums">{c.delivered_count}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Orders</p><p className="text-2xl font-semibold tabular-nums">{c.orders_count} · {money(c.orders_revenue)}</p></CardContent></Card>
      </div>

      {canWrite && (
        <Card>
          <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
          <CardContent>
            <CampaignActions id={c.id} status={c.status} isAdmin={me.role === 'admin'} />
          </CardContent>
        </Card>
      )}

      {c.message_body && (
        <Card>
          <CardHeader><CardTitle>Message preview</CardTitle></CardHeader>
          <CardContent>
            <div className="rounded-lg bg-muted p-4 text-sm whitespace-pre-wrap">{c.message_body}</div>
          </CardContent>
        </Card>
      )}

      {editable && <CampaignForm campaign={c} offers={offers ?? []} />}

      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p><span className="text-muted-foreground">Scheduled:</span> {c.scheduled_at ? date(c.scheduled_at) : 'Not scheduled'}</p>
          <p><span className="text-muted-foreground">Sent:</span> {c.sent_at ? date(c.sent_at) : 'Not sent yet'}</p>
          <p><span className="text-muted-foreground">Est. cost:</span> {money(c.est_cost)}</p>
          <p><span className="text-muted-foreground">Actual cost:</span> {money(c.actual_cost)}</p>
          {c.notes && <p><span className="text-muted-foreground">Notes:</span> {c.notes}</p>}
        </CardContent>
      </Card>
    </div>
  )
}
