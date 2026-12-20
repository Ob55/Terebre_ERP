'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function openPeriod(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const month = Number(f.get('period_month'))
  const year = Number(f.get('period_year'))
  if (month < 1 || month > 12 || year < 2020) return { error: 'Enter a valid month and year.' }
  const supabase = await createClient()
  const { error } = await supabase.from('accounting_periods').upsert(
    { period_month: month, period_year: year, status: 'open' },
    { onConflict: 'period_month,period_year' }
  )
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/periods')
  return { ok: `Period ${month}/${year} opened.` }
}

export async function closePeriod(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('period_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('accounting_periods').update({
    status: 'closed', closed_by: me.id, closed_at: new Date().toISOString(),
  }).eq('id', id).eq('status', 'open')
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/periods')
  return { ok: 'Period closed. No further edits allowed for this month.' }
}
