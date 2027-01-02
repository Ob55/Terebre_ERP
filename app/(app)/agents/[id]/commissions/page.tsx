import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { GenerateCommission } from './generate-form'
import { PagedBody } from '@/components/pager'

export const metadata = { title: 'Agent Commissions' }

export default async function AgentCommissionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await requireRole('admin', 'lead', 'finance')
  const canEdit = me.role === 'admin' || me.role === 'lead'
  const supabase = await createClient()

  const [{ data: agent }, { data: statements }] = await Promise.all([
    supabase.from('agents').select('id, name, phone, commission_rate').eq('id', id).single(),
    supabase.from('commission_statements').select('*').eq('agent_id', id).order('period_end', { ascending: false }).limit(24),
  ])

  if (!agent) notFound()

  const card = 'rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/agents/${id}`} className="grid size-9 place-items-center rounded-xl bg-background neu-raised-sm hover:text-foreground active:neu-pressed">
          <ArrowLeft className="size-4" />
        </Link>
        <PageHeader title={`${agent.name} — Commissions`} description={`Rate: ${agent.commission_rate ?? 0}%`} />
      </div>

      {canEdit && (
        <div className={card}>
          <h2 className="text-base font-semibold mb-3">Generate Statement</h2>
          <GenerateCommission agentId={id} />
        </div>
      )}

      <div className={card}>
        <h2 className="text-base font-semibold mb-3">Commission Statements</h2>
        {(statements ?? []).length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4">Period</th>
                  <th className="py-2 pr-4 text-right">Sales</th>
                  <th className="py-2 pr-4 text-right">Rate</th>
                  <th className="py-2 pr-4 text-right">Commission</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Paid</th>
                </tr>
              </thead>
              <PagedBody className="divide-y">
                {(statements ?? []).map(s => (
                  <tr key={s.id}>
                    <td className="py-2 pr-4">{date(s.period_start)} - {date(s.period_end)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{money(s.total_sales)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{s.commission_rate}%</td>
                    <td className="py-2 pr-4 text-right tabular-nums font-medium">{money(s.commission_amount)}</td>
                    <td className="py-2 pr-4"><StatusBadge status={s.status} /></td>
                    <td className="py-2 text-muted-foreground">{s.paid_at ? date(s.paid_at) : '-'}</td>
                  </tr>
                ))}
              </PagedBody>
            </table>
          </div>
        ) : <p className="text-muted-foreground">No commission statements yet.</p>}
      </div>
    </div>
  )
}
