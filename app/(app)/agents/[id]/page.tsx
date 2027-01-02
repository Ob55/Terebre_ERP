import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { AgentForm } from '../agent-form'

export default async function AgentPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: agent }, { data: commissions }, { data: orders }] = await Promise.all([
    supabase.from('agents').select('*').eq('id', id).maybeSingle(),
    supabase.from('commissions').select('id, sale_amount, commission_rate, commission_amount, status, created_at, sales_orders(so_no)')
      .eq('agent_id', id).order('created_at', { ascending: false }).limit(1000),
    supabase.from('sales_orders').select('id, so_no, txn_date, total, status, customers(full_name)')
      .eq('agent_id', id).order('created_at', { ascending: false }).limit(1000),
  ])
  if (!agent) notFound()
  const canWrite = me.role !== 'viewer'
  const totalCommission = (commissions ?? []).reduce((s, c) => s + Number(c.commission_amount), 0)
  const pendingCommission = (commissions ?? []).filter((c) => c.status === 'pending').reduce((s, c) => s + Number(c.commission_amount), 0)
  return (
    <div className="space-y-6">
      <PageHeader title={agent.full_name} description={`${agent.agent_code} · ${agent.territory ?? 'No territory'}`}>
        <StatusBadge status={agent.status} />
        <Link href={`/agents/${id}/commissions`} className="ml-2 inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Commission statements
        </Link>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Total commission', money(totalCommission)],
          ['Pending payout', money(pendingCommission)],
          ['Sales attributed', String((orders ?? []).length)],
        ].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-2xl font-semibold tabular-nums">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Sales attributed</CardTitle></CardHeader>
        <CardContent>
          <DataTable filename={`agent-sales-${agent.agent_code}`} rows={(orders ?? []).map((o) => {
            const c = o.customers as unknown as { full_name: string } | null
            return { id: o.id, _href: `/sales-orders/${o.id}`, so_no: o.so_no, date: o.txn_date, customer: c?.full_name ?? '', total: o.total, status: o.status } as Row
          })} columns={[
            { key: 'so_no', header: 'Order' }, { key: 'date', header: 'Date', kind: 'date' },
            { key: 'customer', header: 'Customer' }, { key: 'total', header: 'Total', kind: 'money' },
            { key: 'status', header: 'Status', kind: 'status' },
          ]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Commission history</CardTitle></CardHeader>
        <CardContent>
          <DataTable pageParam="commissions" filename={`commissions-${agent.agent_code}`} rows={(commissions ?? []).map((c) => {
            const so = c.sales_orders as unknown as { so_no: string } | null
            return { id: c.id, order: so?.so_no ?? '', sale: c.sale_amount, rate: `${c.commission_rate}%`, commission: c.commission_amount, status: c.status } as Row
          })} columns={[
            { key: 'order', header: 'Order' }, { key: 'sale', header: 'Sale amount', kind: 'money' },
            { key: 'rate', header: 'Rate' }, { key: 'commission', header: 'Commission', kind: 'money' },
            { key: 'status', header: 'Status', kind: 'status' },
          ]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent><AgentForm agent={agent} readOnly={!canWrite} /></CardContent>
      </Card>
    </div>
  )
}
