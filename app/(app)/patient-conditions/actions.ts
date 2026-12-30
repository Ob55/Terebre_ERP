'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { DOSES } from '@/lib/patient'
import type { ActionState } from '@/lib/types'

export async function markCalled(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const supabase = await createClient()
  // Only while waiting, so a second click never replaces who called first.
  const { error } = await supabase.from('patient_conditions')
    .update({ status: 'called', called_by: me.id, called_at: new Date().toISOString() })
    .eq('id', String(f.get('id'))).eq('status', 'waiting')
  if (error) return { error: friendly(error) }
  revalidatePath('/patient-conditions', 'layout')
  revalidatePath('/dashboard')
  return { ok: 'Marked as called.' }
}

export type RxLine = { product_id: string; dose: string; days: string; instructions: string }

export async function prescribe(customerId: string, lines: RxLine[], note: string): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const items = lines.map((l) => ({ product_id: l.product_id, dose: l.dose, days: l.days ? Number(l.days) : null, instructions: String(l.instructions ?? '').trim() }))
  if (!items.length || items.some((i) => !i.product_id)) return { error: 'Choose a product on every line.' }
  if (items.some((i) => !DOSES.includes(i.dose))) return { error: 'Choose a dose on every line.' }
  if (items.some((i) => i.days !== null && !(Number.isInteger(i.days) && i.days >= 1 && i.days <= 365))) return { error: 'Days must be a whole number from 1 to 365.' }
  if (new Set(items.map((i) => i.product_id)).size !== items.length) return { error: 'The same product is on two lines. Remove one.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('create_prescription', { p_customer: customerId, p_note: note, p_items: items })
  if (error) return { error: friendly(error) }
  revalidatePath(`/patient-conditions/${customerId}`)
  return { ok: 'Prescription sent to the patient.' }
}

export async function cancelPrescription(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const { error } = await (await createClient()).rpc('cancel_prescription', { p_id: String(f.get('id')) })
  if (error) return { error: friendly(error) }
  revalidatePath('/patient-conditions', 'layout')
  return { ok: 'Cancelled.' }
}
