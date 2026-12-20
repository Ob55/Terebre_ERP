'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = 'REF-'
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return code
}

export async function createReferralCode(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const customer_id = String(f.get('customer_id') ?? '').trim()
  if (!customer_id) return { error: 'Choose a customer.' }
  const reward_value = Number(f.get('reward_value') || 500)
  const max_uses = f.get('max_uses') ? Number(f.get('max_uses')) : null
  const supabase = await createClient()
  const code = generateCode()
  const { error } = await supabase.from('referral_codes').insert({
    customer_id, code, reward_value, max_uses,
  })
  if (error) return { error: friendly(error) }
  await supabase.from('customers').update({ referral_code: code }).eq('id', customer_id)
  revalidatePath('/referrals')
  return { ok: `Referral code ${code} created.` }
}
