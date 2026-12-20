'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'
import { revalidatePath } from 'next/cache'

export async function createMembership(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin', 'lead')
  const supabase = await createClient()
  const customerId = f.get('customer_id')?.toString()
  const tierId = f.get('tier_id')?.toString()
  if (!customerId || !tierId) return { error: 'Customer and tier are required' }

  const { data: tier } = await supabase.from('membership_tiers').select('term_months').eq('id', tierId).single()
  if (!tier) return { error: 'Tier not found' }

  const startDate = new Date()
  const endDate = new Date(startDate)
  endDate.setMonth(endDate.getMonth() + tier.term_months)

  const { error } = await supabase.from('memberships').insert({
    customer_id: customerId,
    tier_id: tierId,
    start_date: startDate.toISOString().slice(0, 10),
    end_date: endDate.toISOString().slice(0, 10),
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/memberships')
  return { ok: 'Membership created' }
}

export async function saveTier(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin')
  const supabase = await createClient()
  const id = f.get('id')?.toString()
  const name = f.get('name')?.toString()
  if (!name) return { error: 'Name is required' }

  const row = {
    name,
    description: f.get('description')?.toString() || null,
    price: Number(f.get('price')) || 0,
    term_months: Number(f.get('term_months')) || 12,
    lab_panels_included: Number(f.get('lab_panels_included')) || 0,
    consultations_included: Number(f.get('consultations_included')) || 0,
    member_discount_pct: Number(f.get('member_discount_pct')) || 0,
    coach_access: f.get('coach_access') === 'on',
  }

  if (id) {
    const { error } = await supabase.from('membership_tiers').update(row).eq('id', id)
    if (error) return { error: friendly(error) }
  } else {
    const { error } = await supabase.from('membership_tiers').insert(row)
    if (error) return { error: friendly(error) }
  }
  revalidatePath('/memberships')
  return { ok: id ? 'Tier updated' : 'Tier created' }
}
