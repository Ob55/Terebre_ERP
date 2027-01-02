import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { date } from '@/lib/format'

export const metadata = { title: 'Lab Bookings' }

export default async function LabBookingsPage() {
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()

  const { data } = await supabase.from('lab_bookings')
    .select('*, customers(full_name), partner_labs(name)')
    .order('created_at', { ascending: false }).limit(1000)

  const rows: Row[] = (data ?? []).map((b) => ({
    id: b.id,
    customer: (b.customers as unknown as { full_name: string } | null)?.full_name ?? '-',
    lab: (b.partner_labs as unknown as { name: string } | null)?.name ?? '-',
    panel: b.panel_name,
    type: b.booking_type === 'home_collection' ? 'Home collection' : 'Lab visit',
    date: b.booking_date ? date(b.booking_date) : '-',
    time: b.booking_time ?? '-',
    status: b.status,
  }))

  return (
    <div>
      <PageHeader title="Lab Bookings" description="Partner lab visits and home sample collections." />
      <DataTable filename="lab-bookings" searchPlaceholder="Search customer or panel" rows={rows} columns={[
        { key: 'customer', header: 'Customer' },
        { key: 'lab', header: 'Lab' },
        { key: 'panel', header: 'Panel' },
        { key: 'type', header: 'Type' },
        { key: 'date', header: 'Date' },
        { key: 'time', header: 'Time' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
