'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'

export async function updateCustomerProfile(data: { phone: string; email: string; location: string }) {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { ok: false, error: me }

  const profile = me as Profile
  const db = await createClient()

  const { error } = await db.from('customers').update({
    phone: data.phone || null,
    email: data.email || null,
    location: data.location || null,
  }).eq('id', profile.customer_id!)

  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

export async function updateBodyMetrics(data: { weight_kg: number | null; height_cm: number | null; weight_target_kg: number | null }) {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { ok: false, error: me }

  const profile = me as Profile
  const db = await createClient()

  const bmi = data.weight_kg && data.height_cm
    ? Math.round((data.weight_kg / ((data.height_cm / 100) ** 2)) * 10) / 10
    : null

  const { error } = await db.from('health_profiles').upsert({
    customer_id: profile.customer_id!,
    weight_kg: data.weight_kg,
    height_cm: data.height_cm,
    weight_target_kg: data.weight_target_kg,
    bmi,
  }, { onConflict: 'customer_id' })

  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
