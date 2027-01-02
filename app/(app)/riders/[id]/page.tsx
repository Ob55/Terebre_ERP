import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { RiderForm } from '../rider-form'

export default async function RiderPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: rider }, { data: dns }] = await Promise.all([
    supabase.from('riders').select('*').eq('id', id).maybeSingle(),
    supabase.from('delivery_notes')
      .select('id, dn_no, delivery_date, status, customers(full_name)')
      .eq('rider_id', id).order('delivery_date', { ascending: false }).limit(1000),
  ])
  if (!rider) notFound()
  const canWrite = me.role !== 'viewer'
  return (
    <div className="space-y-6">
      <PageHeader title={rider.full_name} description={`${rider.type} · ${rider.phone}`} />
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent><RiderForm rider={rider} readOnly={!canWrite} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Delivery history</CardTitle></CardHeader>
        <CardContent>
          <DataTable filename={`deliveries-${rider.full_name}`} rows={(dns ?? []).map((d) => {
            const c = d.customers as unknown as { full_name: string } | null
            return { id: d.id, _href: `/delivery-notes/${d.id}`, dn_no: d.dn_no, date: d.delivery_date, customer: c?.full_name ?? '', status: d.status } as Row
          })} columns={[
            { key: 'dn_no', header: 'DN' }, { key: 'date', header: 'Date', kind: 'date' },
            { key: 'customer', header: 'Customer' }, { key: 'status', header: 'Status', kind: 'status' },
          ]} />
        </CardContent>
      </Card>
    </div>
  )
}
