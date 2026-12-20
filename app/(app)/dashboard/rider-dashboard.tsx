import { createClient } from '@/lib/supabase/server'
import { date as fmtDate } from '@/lib/format'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'

export async function RiderDashboard({ riderUserId }: { riderUserId: string }) {
  const supabase = await createClient()

  const { data: rider } = await supabase.from('riders').select('id, name')
    .eq('user_id', riderUserId).maybeSingle()

  if (!rider) {
    return (
      <div className="rounded-2xl border p-6 text-center text-sm text-muted-foreground">
        Your user account is not linked to a rider profile. Contact the admin.
      </div>
    )
  }

  const [{ data: stats }, { data: deliveries }] = await Promise.all([
    supabase.from('v_rider_dashboard').select('*').eq('rider_id', rider.id).maybeSingle(),
    supabase.from('delivery_notes').select('id, dn_no, delivery_status, delivery_code, dispatched_at, delivered_at, delivery_zones(name), sales_orders(so_no, customers(full_name))')
      .eq('rider_id', rider.id)
      .in('delivery_status', ['pending', 'dispatched'])
      .order('created_at', { ascending: false }).limit(20),
  ])

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Welcome, {rider.name}</h1>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Pending</p>
          <p className="text-2xl font-semibold tabular-nums">{Number(stats?.pending_deliveries ?? 0)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Dispatched</p>
          <p className="text-2xl font-semibold tabular-nums">{Number(stats?.dispatched_today ?? 0)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Delivered today</p>
          <p className="text-2xl font-semibold tabular-nums text-green-600">{Number(stats?.delivered_today ?? 0)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Failed today</p>
          <p className={`text-2xl font-semibold tabular-nums ${Number(stats?.failed_today ?? 0) > 0 ? 'text-red-600' : ''}`}>{Number(stats?.failed_today ?? 0)}</p>
        </CardContent></Card>
      </div>

      <div className="rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]">
        <h2 className="text-base font-semibold mb-2">My Deliveries</h2>
        <DataTable filename="my-deliveries" rows={(deliveries ?? []).map(d => {
          const so = d.sales_orders as unknown as { so_no: string; customers: { full_name: string } | null } | null
          const zone = d.delivery_zones as unknown as { name: string } | null
          return {
            id: d.id, _href: `/delivery-notes/${d.id}`, dn_no: d.dn_no,
            customer: so?.customers?.full_name ?? '', zone: zone?.name ?? '',
            code: d.delivery_code ?? '-', status: d.delivery_status,
          } as Row
        })} columns={[
          { key: 'dn_no', header: 'DN#' }, { key: 'customer', header: 'Customer' },
          { key: 'zone', header: 'Zone' }, { key: 'code', header: 'Code' },
          { key: 'status', header: 'Status', kind: 'status' },
        ]} />
      </div>
    </div>
  )
}
