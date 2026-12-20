import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { ResolveForm } from './resolve-form'

export default async function ComplaintPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: c } = await supabase.from('complaints')
    .select('*, customers(full_name, customer_no)')
    .eq('id', id).maybeSingle()
  if (!c) notFound()
  const cust = c.customers as unknown as { full_name: string; customer_no: string }
  const canWrite = me.role !== 'viewer'
  return (
    <div className="space-y-6">
      <PageHeader title={`Complaint ${c.complaint_no}`} description={`${cust.full_name} (${cust.customer_no})`}>
        <StatusBadge status={c.status} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Category', c.category], ['Priority', c.priority],
          ['Logged', date(c.created_at)], ['Status', c.status],
        ].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-lg font-semibold capitalize">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Description</CardTitle></CardHeader>
        <CardContent><p className="whitespace-pre-wrap text-sm">{c.description}</p></CardContent>
      </Card>
      {c.resolution && (
        <Card>
          <CardHeader><CardTitle>Resolution</CardTitle></CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">{c.resolution}</p>
            {c.resolved_at && <p className="mt-2 text-xs text-muted-foreground">Resolved {date(c.resolved_at)}</p>}
          </CardContent>
        </Card>
      )}
      {canWrite && c.status !== 'resolved' && c.status !== 'closed' && (
        <Card>
          <CardHeader><CardTitle>Resolve this complaint</CardTitle></CardHeader>
          <CardContent><ResolveForm id={c.id} /></CardContent>
        </Card>
      )}
      {c.notes && (
        <Card>
          <CardHeader><CardTitle>Internal notes</CardTitle></CardHeader>
          <CardContent><p className="whitespace-pre-wrap text-sm">{c.notes}</p></CardContent>
        </Card>
      )}
    </div>
  )
}
