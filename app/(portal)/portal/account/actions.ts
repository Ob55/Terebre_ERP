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
