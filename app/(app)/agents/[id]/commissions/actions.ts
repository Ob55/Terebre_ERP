'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function generateCommission(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const agentId = String(f.get('agent_id'))
  const periodStart = String(f.get('period_start'))
  const periodEnd = String(f.get('period_end'))

  if (!periodStart || !periodEnd) return { error: 'Select a date range.' }
  if (periodStart > periodEnd) return { error: 'Start date must be before end date.' }

  const supabase = await createClient()

  const { data: agent } = await supabase.from('agents').select('commission_rate').eq('id', agentId).single()
  if (!agent) return { error: 'Agent not found.' }

  const rate = Number(agent.commission_rate ?? 0)
  if (rate <= 0) return { error: 'Agent has no commission rate set. Update the agent profile first.' }

  const { data: invoices } = await supabase.from('invoices')
    .select('id, invoice_no, total, customers(full_name)')
    .eq('agent_id', agentId)
    .gte('issued_on', periodStart)
    .lte('issued_on', periodEnd)
    .eq('status', 'paid')

  const totalSales = (invoices ?? []).reduce((sum, inv) => sum + Number(inv.total ?? 0), 0)
  const commissionAmount = Math.round(totalSales * rate) / 100

  const { data: statement, error } = await supabase.from('commission_statements').insert({
    agent_id: agentId,
    period_start: periodStart,
    period_end: periodEnd,
    total_sales: totalSales,
    commission_rate: rate,
    commission_amount: commissionAmount,
    status: 'draft',
  }).select('id').single()
  if (error) return { error: friendly(error) }

  if (invoices && invoices.length > 0) {
    const lines = invoices.map(inv => ({
      statement_id: statement.id,
      invoice_id: inv.id,
      invoice_no: inv.invoice_no,
      customer_name: (inv.customers as unknown as { full_name: string } | null)?.full_name ?? '',
      sale_amount: Number(inv.total ?? 0),
      commission: Math.round(Number(inv.total ?? 0) * rate) / 100,
    }))
    await supabase.from('commission_lines').insert(lines)
  }

  revalidatePath(`/agents/${agentId}/commissions`)
  return { ok: `Statement generated: KES ${commissionAmount.toLocaleString()} on ${(invoices ?? []).length} invoices.` }
}
