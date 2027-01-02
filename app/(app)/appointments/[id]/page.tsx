import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { AppointmentActions } from './appointment-actions'
import { clock, date, dateTime } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { CustomerPanel, Facts, Panel, RecordHero, Split, recordLink } from '@/components/record'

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
    <div className="space-y-6">
      <RecordHero back={{ href: '/appointments', label: 'Appointments' }} label={`Appointment ${apt.appointment_no}`} title={c.full_name} status={apt.status}
        meta={[MODE_LABELS[apt.mode] ?? apt.mode, `${apt.duration_min} minutes`, apt.is_free_intro && 'free intro consultation']} amountLabel={date(apt.scheduled_at)} amount={clock(apt.scheduled_at)} struck={apt.status === 'cancelled'} />
      <Split aside={<>
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no, displayPhone(c.phone), c.email]} />
        {(apt.formulation_request_id || apt.quote_id || apt.so_id) && (
          <Panel title="Linked records">
            <Facts items={[
              ['Formulation request', apt.formulation_request_id && <Link href={`/formulation-requests/${apt.formulation_request_id}`} className={recordLink}>View</Link>],
              ['Quotation', apt.quote_id && <Link href={`/quotations/${apt.quote_id}`} className={recordLink}>View</Link>],
              ['Sales order', apt.so_id && <Link href={`/sales-orders/${apt.so_id}`} className={recordLink}>View</Link>],
            ]} />
          </Panel>
        )}
      </>}>
        {canWrite && !['completed', 'cancelled', 'no_show'].includes(apt.status) && <Panel title="Next step"><AppointmentActions appointmentId={apt.id} status={apt.status} /></Panel>}
        <Panel title="Appointment details">
          <Facts wide items={[
            ['Date and time', dateTime(apt.scheduled_at)], ['How', MODE_LABELS[apt.mode] ?? apt.mode], ['Duration', `${apt.duration_min} minutes`], ['Practitioner', apt.practitioner],
            ['Became a sale', apt.is_free_intro && (apt.converted_to_sale ? 'Yes' : 'Not yet')], ['Recommended next', apt.recommended_next], ['Follow-up', apt.follow_up_date && date(apt.follow_up_date)], ['Notes', apt.notes],
          ]} />
        </Panel>
        {apt.outcome_notes && <Panel title="Outcome"><p className="max-w-[75ch] whitespace-pre-wrap">{apt.outcome_notes}</p></Panel>}
      </Split>
    </div>
  )
}
