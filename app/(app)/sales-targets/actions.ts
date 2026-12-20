'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createTarget(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const startDate = String(f.get('start_date') ?? '').trim()
  const endDate = String(f.get('end_date') ?? '').trim()
  if (!startDate || !endDate) return { error: 'Enter start and end dates.' }

  const revenue = Number(f.get('target_revenue') ?? 0)
  const orders = Number(f.get('target_orders') ?? 0)
  const newCust = Number(f.get('target_new_customers') ?? 0)
  if (revenue <= 0 && orders <= 0 && newCust <= 0) return { error: 'Set at least one target.' }

  const supabase = await createClient()
  const { error } = await supabase.from('sales_targets').insert({
    period: String(f.get('period') ?? 'monthly'),
    start_date: startDate,
    end_date: endDate,
    target_revenue: revenue,
    target_orders: orders,
    target_new_customers: newCust,
    assigned_to: String(f.get('assigned_to') ?? '').trim() || null,
    notes: String(f.get('notes') ?? '').trim() || null,
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/sales-targets')
  return { ok: 'Target created.' }
}
