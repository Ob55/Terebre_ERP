'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function upsertBudget(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const month = String(f.get('month') ?? '').trim()
  const category_id = String(f.get('category_id') ?? '').trim()
  const amount = Number(f.get('amount'))
  if (!month || !category_id) return { error: 'Select a month and category.' }
  if (!(amount >= 0)) return { error: 'Enter a valid budget amount.' }
  const supabase = await createClient()
  const { error } = await supabase.from('budgets').upsert(
    { month: month + '-01', category_id, amount, cost_centre_id: null },
    { onConflict: 'month,category_id,cost_centre_id' }
  )
  if (error) return { error: friendly(error) }
  revalidatePath('/budgets')
  return { ok: 'Budget saved.' }
}

export async function bulkSaveBudgets(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const month = String(f.get('month') ?? '').trim()
  if (!month) return { error: 'Select a month.' }
  const supabase = await createClient()
  const entries = f.getAll('category_id').map((id, i) => ({
    month: month + '-01',
    category_id: String(id),
    amount: Number(f.getAll('amount')[i] ?? 0),
    cost_centre_id: null,
  })).filter((e) => e.amount > 0)
  if (!entries.length) return { error: 'Enter at least one budget amount.' }
  const { error } = await supabase.from('budgets').upsert(entries, { onConflict: 'month,category_id,cost_centre_id' })
  if (error) return { error: friendly(error) }
  revalidatePath('/budgets')
  return { ok: `Saved ${entries.length} budget lines.` }
}
