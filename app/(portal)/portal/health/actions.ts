'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readHealth, type Health } from '@/lib/patient'
import type { ActionState } from '@/lib/types'

export async function sendHealth(health: Health, consent: boolean): Promise<ActionState> {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { error: me }
  const read = readHealth(health)
  if ('error' in read) return { error: read.error }
  if (consent !== true) return { error: 'Tick the box so the care team may read this.' }

  const supabase = await createClient()
  const { error } = await supabase.from('patient_conditions')
    .insert({ customer_id: me.customer_id, ...read.row, consent_at: new Date().toISOString() })
  if (error) return { error: friendly(error) }
  revalidatePath('/portal', 'layout')
  return { ok: 'Sent. The doctor will call you.' }
}
