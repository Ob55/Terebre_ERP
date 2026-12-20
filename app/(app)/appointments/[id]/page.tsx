import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AppointmentActions } from './appointment-actions'

const MODE_LABELS: Record<string, string> = {
  in_person_nyeri: 'In-person (Nyeri)', in_person_nairobi: 'In-person (Nairobi)', phone: 'Phone call', video: 'Video call',
}

export default async function AppointmentPage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: apt } = await supabase.from('appointments')
    .select('*, customers(id, full_name, customer_no, phone, email)')
    .eq('id', id).maybeSingle()
  if (!apt) notFound()
  const c = apt.customers as unknown as { id: string; full_name: string; customer_no: string; phone: string; email: string | null }
  const canWrite = me.role !== 'viewer'

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={`Appointment ${apt.appointment_no}`} description={`${dateTime(apt.scheduled_at)} · ${c.full_name}`}>
        <StatusBadge status={apt.status} />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Customer</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
          {c.phone && <p>{c.phone}</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Details</p>
          <p>Date: {dateTime(apt.scheduled_at)}</p>
          <p>Mode: {MODE_LABELS[apt.mode] ?? apt.mode}</p>
          <p>Duration: {apt.duration_min} minutes</p>
          <p>Practitioner: {apt.practitioner}</p>
          {apt.is_free_intro && <p className="font-medium text-primary">Free intro consultation</p>}
          {apt.is_free_intro && <p>Converted: {apt.converted_to_sale ? 'Yes' : 'Not yet'}</p>}
          {apt.recommended_next && <p>Recommended: {apt.recommended_next}</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Links</p>
          {apt.formulation_request_id && <p>Request: <Link href={`/formulation-requests/${apt.formulation_request_id}`} className="hover:underline">View</Link></p>}
          {apt.quote_id && <p>Quotation: <Link href={`/quotations/${apt.quote_id}`} className="hover:underline">View</Link></p>}
          {apt.so_id && <p>Order: <Link href={`/sales-orders/${apt.so_id}`} className="hover:underline">View</Link></p>}
          {apt.follow_up_date && <p>Follow-up: {date(apt.follow_up_date)}</p>}
        </CardContent></Card>
      </div>

      {apt.outcome_notes && (
        <Card>
          <CardHeader><CardTitle>Outcome</CardTitle></CardHeader>
          <CardContent className="text-sm">
            <p className="whitespace-pre-wrap">{apt.outcome_notes}</p>
          </CardContent>
        </Card>
      )}

      {apt.notes && (
        <Card>
          <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
          <CardContent className="text-sm"><p>{apt.notes}</p></CardContent>
        </Card>
      )}

      {canWrite && <AppointmentActions appointmentId={apt.id} status={apt.status} />}
    </div>
  )
}
