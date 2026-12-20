import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'

export async function AgentDashboard({ agentUserId }: { agentUserId: string }) {
  const supabase = await createClient()

  const { data: agent } = await supabase.from('agents').select('id, name, commission_rate')
    .eq('user_id', agentUserId).maybeSingle()

  if (!agent) {
    return (
      <div className="rounded-2xl border p-6 text-center text-sm text-muted-foreground">
        Your user account is not linked to an agent profile. Contact the admin.
      </div>
    )
  }

  const [{ data: stats }, { data: recentOrders }, { data: pendingCommissions }] = await Promise.all([
    supabase.from('v_agent_dashboard').select('*').eq('agent_id', agent.id).maybeSingle(),
    supabase.from('sales_orders').select('id, so_no, txn_date, total, status, customers(full_name)')
      .eq('agent_id', agent.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('commission_statements').select('id, period_start, period_end, commission_amount, status')
      .eq('agent_id', agent.id).eq('status', 'draft').order('period_end', { ascending: false }).limit(5),
  ])

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Welcome, {agent.name}</h1>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Sales (30 days)</p>
          <p className="text-2xl font-semibold tabular-nums">{money(Number(stats?.sales_30d ?? 0))}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Orders (30 days)</p>
          <p className="text-2xl font-semibold tabular-nums">{Number(stats?.orders_30d ?? 0)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">New customers (30 days)</p>
          <p className="text-2xl font-semibold tabular-nums">{Number(stats?.new_customers_30d ?? 0)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Pending orders</p>
          <p className="text-2xl font-semibold tabular-nums">{Number(stats?.pending_orders ?? 0)}</p>
        </CardContent></Card>
      </div>

      {(pendingCommissions ?? []).length > 0 && (
        <div className={card}>
          <h2 className="text-base font-semibold mb-2">Pending Commission Statements</h2>
          <ul className="divide-y text-sm">
            {(pendingCommissions ?? []).map(c => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>{c.period_start} to {c.period_end}</span>
                <span className="font-semibold tabular-nums">{money(Number(c.commission_amount))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={card}>
        <h2 className="text-base font-semibold mb-2">Recent Orders</h2>
        <DataTable filename="my-orders" rows={(recentOrders ?? []).map(o => {
          const cust = o.customers as unknown as { full_name: string } | null
          return { id: o.id, _href: `/sales-orders/${o.id}`, so_no: o.so_no, date: o.txn_date, customer: cust?.full_name ?? '', total: o.total, status: o.status } as Row
        })} columns={[
          { key: 'so_no', header: 'Order' }, { key: 'date', header: 'Date', kind: 'date' },
          { key: 'customer', header: 'Customer' }, { key: 'total', header: 'Total', kind: 'money' },
          { key: 'status', header: 'Status', kind: 'status' },
        ]} />
      </div>
    </div>
  )
}
