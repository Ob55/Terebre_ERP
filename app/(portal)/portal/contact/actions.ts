'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'

export async function submitFeedback(data: { reason: string; name: string; phone: string; message: string }) {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { ok: false, error: me }

  const profile = me as Profile
  const db = await createClient()

  const { error } = await db.from('customer_feedback').insert({
    customer_id: profile.customer_id,
    user_id: profile.id,
    reason: data.reason,
    name: data.name || profile.full_name,
    phone: data.phone || null,
    message: data.message,
  })

  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
