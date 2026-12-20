'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function topUpFloat(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const account_id = String(f.get('account_id'))
  const amount = Number(f.get('amount'))
  const reference = String(f.get('reference') ?? '').trim()
  if (!(amount > 0)) return { error: 'Enter an amount above zero.' }
  if (!reference) return { error: 'Enter a payment reference (M-Pesa or bank ref).' }
  const supabase = await createClient()
  const { data: acct } = await supabase.from('staff_accounts').select('balance').eq('id', account_id).single()
  if (!acct) return { error: 'Staff account not found.' }
  const newBalance = Number(acct.balance ?? 0) + amount
  const { error } = await supabase.from('staff_accounts').update({
    balance: newBalance, updated_at: new Date().toISOString(),
  }).eq('id', account_id)
  if (error) return { error: friendly(error) }
  revalidatePath('/staff-accounts')
  revalidatePath(`/staff-accounts/${account_id}`)
  return { ok: `Float topped up by KES ${amount.toLocaleString()}.` }
}

export async function sweepAccount(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const account_id = String(f.get('account_id'))
  const supabase = await createClient()
  const { data: acct } = await supabase.from('staff_accounts')
    .select('balance, carry_over_limit').eq('id', account_id).single()
  if (!acct) return { error: 'Staff account not found.' }
  const bal = Number(acct.balance ?? 0)
  const carry = Number(acct.carry_over_limit ?? 0)
  if (bal <= carry) return { ok: 'Nothing to sweep. Balance is at or below carry-over limit.' }
  const { error } = await supabase.from('staff_accounts').update({
    balance: carry, updated_at: new Date().toISOString(),
  }).eq('id', account_id)
  if (error) return { error: friendly(error) }
  revalidatePath('/staff-accounts')
  revalidatePath(`/staff-accounts/${account_id}`)
  return { ok: `Swept KES ${(bal - carry).toLocaleString()}. Balance set to carry-over limit.` }
}
