import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/status-badge'
import { MarkDoneButton } from './mark-done'
import { PagedBody } from '@/components/pager'

export default async function FollowUpsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const today = new Date().toISOString().slice(0, 10)
  const [{ data: pending }, { data: overdue }, { data: complaints }] = await Promise.all([
    supabase.from('crm_activities')
      .select('id, activity_type, subject, follow_up_date, customers(id, full_name, customer_no)')
      .eq('follow_up_done', false).gte('follow_up_date', today)
      .order('follow_up_date').limit(1000),
    supabase.from('crm_activities')
      .select('id, activity_type, subject, follow_up_date, customers(id, full_name, customer_no)')
      .eq('follow_up_done', false).lt('follow_up_date', today)
      .order('follow_up_date').limit(1000),
    supabase.from('complaints')
      .select('id, complaint_no, description, status, priority, callback_scheduled, customers(full_name)')
      .in('status', ['open', 'investigating'])
      .order('created_at', { ascending: false }).limit(1000),
  ])
  const canWrite = me.role !== 'viewer'

  return (
    <div className="space-y-6">
      <PageHeader title="Follow-ups" description="Pending customer follow-ups, callbacks and open complaints." />

      {(overdue ?? []).length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-red-600">Overdue ({(overdue ?? []).length})</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Type</TableHead><TableHead>Subject</TableHead><TableHead>Due</TableHead>{canWrite && <TableHead />}</TableRow></TableHeader>
              <PagedBody>
                {(overdue ?? []).map((a) => {
                  const c = a.customers as unknown as { id: string; full_name: string; customer_no: string }
                  return (
                    <TableRow key={a.id}>
                      <TableCell><Link href={`/customers/${c.id}`} className="hover:underline">{c.full_name}</Link></TableCell>
                      <TableCell className="capitalize">{a.activity_type.replace('_', ' ')}</TableCell>
                      <TableCell>{a.subject}</TableCell>
                      <TableCell className="text-red-600">{date(a.follow_up_date)}</TableCell>
                      {canWrite && <TableCell><MarkDoneButton id={a.id} /></TableCell>}
                    </TableRow>
                  )
                })}
              </PagedBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Upcoming ({(pending ?? []).length})</CardTitle></CardHeader>
        <CardContent>
          {(pending ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No upcoming follow-ups.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Type</TableHead><TableHead>Subject</TableHead><TableHead>Due</TableHead>{canWrite && <TableHead />}</TableRow></TableHeader>
              <PagedBody>
                {(pending ?? []).map((a) => {
                  const c = a.customers as unknown as { id: string; full_name: string; customer_no: string }
                  return (
                    <TableRow key={a.id}>
                      <TableCell><Link href={`/customers/${c.id}`} className="hover:underline">{c.full_name}</Link></TableCell>
                      <TableCell className="capitalize">{a.activity_type.replace('_', ' ')}</TableCell>
                      <TableCell>{a.subject}</TableCell>
                      <TableCell>{date(a.follow_up_date)}</TableCell>
                      {canWrite && <TableCell><MarkDoneButton id={a.id} /></TableCell>}
                    </TableRow>
                  )
                })}
              </PagedBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Open complaints ({(complaints ?? []).length})</CardTitle></CardHeader>
        <CardContent>
          {(complaints ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No open complaints.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Complaint</TableHead><TableHead>Customer</TableHead><TableHead>Priority</TableHead><TableHead>Status</TableHead><TableHead>Callback</TableHead></TableRow></TableHeader>
              <PagedBody>
                {(complaints ?? []).map((co) => {
                  const cust = co.customers as unknown as { full_name: string }
                  return (
                    <TableRow key={co.id}>
                      <TableCell><Link href={`/complaints/${co.id}`} className="hover:underline font-medium">{co.complaint_no}</Link></TableCell>
                      <TableCell>{cust?.full_name}</TableCell>
                      <TableCell><StatusBadge status={co.priority} /></TableCell>
                      <TableCell><StatusBadge status={co.status} /></TableCell>
                      <TableCell>{co.callback_scheduled ? date(co.callback_scheduled) : '—'}</TableCell>
                    </TableRow>
                  )
                })}
              </PagedBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
