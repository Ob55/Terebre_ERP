import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TargetForm } from './target-form'
import { PagedBody } from '@/components/pager'

export default async function SalesTargetsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)

  const [{ data: targets }, { data: monthSales }, { data: monthOrders }, { data: monthNewCustomers }] = await Promise.all([
    supabase.from('sales_targets').select('*, profiles(full_name), agents(full_name)')
      .gte('end_date', monthStart).order('start_date', { ascending: false }),
    supabase.from('invoices').select('total').gte('invoice_date', monthStart).lte('invoice_date', monthEnd),
    supabase.from('sales_orders').select('id').gte('created_at', monthStart),
    supabase.from('customers').select('id').gte('created_at', monthStart),
  ])

  const actualRevenue = (monthSales ?? []).reduce((s, i) => s + Number(i.total ?? 0), 0)
  const actualOrders = (monthOrders ?? []).length
  const actualNewCustomers = (monthNewCustomers ?? []).length
  const canWrite = me.role === 'admin'

  const currentTargets = (targets ?? []).filter(t => t.start_date <= monthEnd && t.end_date >= monthStart)
  const totalTargetRevenue = currentTargets.reduce((s, t) => s + Number(t.target_revenue ?? 0), 0)
  const totalTargetOrders = currentTargets.reduce((s, t) => s + Number(t.target_orders ?? 0), 0)
  const totalTargetNewCust = currentTargets.reduce((s, t) => s + Number(t.target_new_customers ?? 0), 0)
  const revPct = totalTargetRevenue > 0 ? Math.round((actualRevenue / totalTargetRevenue) * 100) : 0
  const ordPct = totalTargetOrders > 0 ? Math.round((actualOrders / totalTargetOrders) * 100) : 0
  const custPct = totalTargetNewCust > 0 ? Math.round((actualNewCustomers / totalTargetNewCust) * 100) : 0

  return (
    <div className="space-y-6">
      <PageHeader title="Sales targets" description="Set and track monthly targets for revenue, orders and customer acquisition." />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">Revenue</p>
            <p className="text-2xl font-semibold tabular-nums">{money(actualRevenue)}</p>
            {totalTargetRevenue > 0 && (
              <>
                <p className="text-xs text-muted-foreground">of {money(totalTargetRevenue)} target</p>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-green-600 transition-all" style={{ width: `${Math.min(revPct, 100)}%` }} />
                </div>
                <p className="mt-1 text-xs font-medium">{revPct}%</p>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">Orders</p>
            <p className="text-2xl font-semibold tabular-nums">{actualOrders}</p>
            {totalTargetOrders > 0 && (
              <>
                <p className="text-xs text-muted-foreground">of {totalTargetOrders} target</p>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-blue-600 transition-all" style={{ width: `${Math.min(ordPct, 100)}%` }} />
                </div>
                <p className="mt-1 text-xs font-medium">{ordPct}%</p>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">New customers</p>
            <p className="text-2xl font-semibold tabular-nums">{actualNewCustomers}</p>
            {totalTargetNewCust > 0 && (
              <>
                <p className="text-xs text-muted-foreground">of {totalTargetNewCust} target</p>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-purple-600 transition-all" style={{ width: `${Math.min(custPct, 100)}%` }} />
                </div>
                <p className="mt-1 text-xs font-medium">{custPct}%</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {canWrite && (
        <Card>
          <CardHeader><CardTitle>Add target</CardTitle></CardHeader>
          <CardContent><TargetForm /></CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>All targets</CardTitle></CardHeader>
        <CardContent>
          {(targets ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No targets set yet.</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead><TableHead>Dates</TableHead>
                  <TableHead>Assigned to</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">New cust.</TableHead>
                </TableRow>
              </TableHeader>
              <PagedBody>
                {(targets ?? []).map((t) => {
                  const p = t.profiles as unknown as { full_name: string } | null
                  const a = t.agents as unknown as { full_name: string } | null
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium capitalize">{t.period}</TableCell>
                      <TableCell className="text-sm">{date(t.start_date)} – {date(t.end_date)}</TableCell>
                      <TableCell>{a?.full_name ?? p?.full_name ?? 'Team'}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(t.target_revenue)}</TableCell>
                      <TableCell className="text-right tabular-nums">{t.target_orders}</TableCell>
                      <TableCell className="text-right tabular-nums">{t.target_new_customers}</TableCell>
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
