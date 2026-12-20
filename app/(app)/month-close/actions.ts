'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function runChecklist(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const month = String(f.get('month') ?? '').trim()
  if (!month) return { error: 'Select a month.' }
  const monthStart = month + '-01'
  const nextMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)
  const monthEnd = new Date(nextMonth.getTime() - 86400000).toISOString().slice(0, 10)
  const supabase = await createClient()

  const checks: { name: string; ok: boolean; detail: string }[] = []

  const { count: unmatchedPayments } = await supabase.from('payments')
    .select('*', { count: 'exact', head: true }).eq('match_status', 'unmatched')
    .gte('received_at', `${monthStart}T00:00:00+03:00`).lte('received_at', `${monthEnd}T23:59:59+03:00`)
  checks.push({ name: 'Unmatched payments', ok: (unmatchedPayments ?? 0) === 0, detail: `${unmatchedPayments ?? 0} unmatched payments` })

  const { count: draftInvoices } = await supabase.from('invoices')
    .select('*', { count: 'exact', head: true }).eq('status', 'draft')
    .gte('invoice_date', monthStart).lte('invoice_date', monthEnd)
  checks.push({ name: 'Draft invoices', ok: (draftInvoices ?? 0) === 0, detail: `${draftInvoices ?? 0} draft invoices` })

  const { count: pendingExpenses } = await supabase.from('expenses')
    .select('*', { count: 'exact', head: true }).eq('status', 'pending')
    .gte('expense_date', monthStart).lte('expense_date', monthEnd)
  checks.push({ name: 'Pending expenses', ok: (pendingExpenses ?? 0) === 0, detail: `${pendingExpenses ?? 0} pending expenses` })

  const { count: openPOs } = await supabase.from('purchase_orders')
    .select('*', { count: 'exact', head: true }).in('status', ['draft', 'sent'])
    .gte('po_date', monthStart).lte('po_date', monthEnd)
  checks.push({ name: 'Open purchase orders', ok: (openPOs ?? 0) === 0, detail: `${openPOs ?? 0} open POs` })

  const { count: pendingGRNs } = await supabase.from('goods_received')
    .select('*', { count: 'exact', head: true }).eq('status', 'pending')
    .gte('received_date', monthStart).lte('received_date', monthEnd)
  checks.push({ name: 'Pending GRNs', ok: (pendingGRNs ?? 0) === 0, detail: `${pendingGRNs ?? 0} pending GRNs` })

  const allOk = checks.every((c) => c.ok)
  revalidatePath('/month-close')
  return { ok: JSON.stringify({ month, checks, allOk }) }
}

export async function closePeriodAndSweep(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const month = String(f.get('month') ?? '').trim()
  if (!month) return { error: 'Select a month.' }
  const year = Number(month.slice(0, 4))
  const mo = Number(month.slice(5, 7))
  const supabase = await createClient()

  const { error: periodError } = await supabase.from('accounting_periods').upsert(
    { period_month: mo, period_year: year, status: 'closed', closed_by: me.id, closed_at: new Date().toISOString() },
    { onConflict: 'period_month,period_year' }
  )
  if (periodError) return { error: friendly(periodError) }

  const { data: accounts } = await supabase.from('staff_accounts').select('id, balance, carry_over_limit').eq('status', 'active')
  let swept = 0
  for (const a of accounts ?? []) {
    const bal = Number(a.balance ?? 0)
    const carry = Number(a.carry_over_limit ?? 0)
    if (bal > carry) {
      await supabase.from('staff_accounts').update({ balance: carry, updated_at: new Date().toISOString() }).eq('id', a.id)
      swept++
    }
  }

  revalidatePath('/month-close')
  revalidatePath('/settings/periods')
  revalidatePath('/staff-accounts')
  return { ok: `Period ${mo}/${year} closed. Swept ${swept} staff account(s).` }
}
