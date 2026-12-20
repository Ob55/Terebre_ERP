import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RequestActions } from './request-actions'

export default async function FormulationRequestPage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: req } = await supabase.from('formulation_requests')
    .select('*, customers(id, full_name, customer_no, phone, email)')
    .eq('id', id).maybeSingle()
  if (!req) notFound()
  const c = req.customers as unknown as { id: string; full_name: string; customer_no: string; phone: string; email: string | null }
  const canWrite = me.role !== 'viewer'

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={`Request ${req.request_no}`} description={`${dateTime(req.created_at)} · ${c.full_name}`}>
        <StatusBadge status={req.status} />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Customer</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
          {c.phone && <p>{c.phone}</p>}
          {c.email && <p>{c.email}</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Details</p>
          <p>Submitted: {dateTime(req.created_at)}</p>
          <p>Consent: {req.consent_given ? `Yes (${date(req.consent_at)})` : 'Not given'}</p>
          {req.quote_id && <p>Quotation: <Link href={`/quotations/${req.quote_id}`} className="font-medium hover:underline">View quote</Link></p>}
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Request</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div><p className="text-muted-foreground">Description</p><p className="whitespace-pre-wrap">{req.description}</p></div>
          {req.health_conditions && <div><p className="text-muted-foreground">Health conditions</p><p>{req.health_conditions}</p></div>}
          {req.current_medicines && <div><p className="text-muted-foreground">Current medicines</p><p>{req.current_medicines}</p></div>}
          {req.allergies && <div><p className="text-muted-foreground">Allergies</p><p>{req.allergies}</p></div>}
          {req.notes && <div><p className="text-muted-foreground">Notes</p><p>{req.notes}</p></div>}
        </CardContent>
      </Card>

      {req.proposal_text && (
        <Card>
          <CardHeader><CardTitle>Proposal</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="whitespace-pre-wrap">{req.proposal_text}</p>
            {req.proposed_at && <p className="text-muted-foreground">Sent {dateTime(req.proposed_at)}</p>}
          </CardContent>
        </Card>
      )}

      {canWrite && <RequestActions requestId={req.id} status={req.status} hasProposal={!!req.proposal_text} />}
    </div>
  )
}
