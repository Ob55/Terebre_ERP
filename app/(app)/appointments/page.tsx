import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Appointments' }

const MODE_LABELS: Record<string, string> = {
  in_person_nyeri: 'Nyeri', in_person_nairobi: 'Nairobi', phone: 'Phone', video: 'Video',
}

export default async function AppointmentsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('appointments')
    .select('id, appointment_no, scheduled_at, mode, practitioner, status, duration_min, customers(full_name, customer_no)')
    .order('scheduled_at', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((a) => {
    const c = a.customers as unknown as { full_name: string; customer_no: string }
    return {
      id: a.id, _href: `/appointments/${a.id}`,
      appointment_no: a.appointment_no, date: a.scheduled_at,
      customer: `${c.full_name} (${c.customer_no})`,
      practitioner: a.practitioner,
      mode: MODE_LABELS[a.mode] ?? a.mode,
      duration: `${a.duration_min} min`,
      status: a.status,
    }
  })
  return (
    <div>
      <PageHeader title="Appointments" description="Consultations with Dr Githae and care team.">
        {me.role !== 'viewer' && <Link href="/appointments/new" className={buttonVariants()}><Plus /> Book appointment</Link>}
      </PageHeader>
      <DataTable filename="appointments" searchPlaceholder="Search appointment, customer" rows={rows} columns={[
        { key: 'appointment_no', header: 'Ref' }, { key: 'date', header: 'Scheduled', kind: 'date' },
        { key: 'customer', header: 'Customer' }, { key: 'practitioner', header: 'Practitioner' },
        { key: 'mode', header: 'Mode' }, { key: 'duration', header: 'Duration' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
