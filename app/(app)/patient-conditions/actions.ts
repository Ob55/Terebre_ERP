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

// SOP: one WhatsApp message after the first missed call, then two more tries.
export async function noAnswer(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const db = await createClient(), id = String(f.get('id'))
  const { data: r } = await db.from('patient_conditions').select('tries').eq('id', id).eq('status', 'waiting').maybeSingle()
  if (!r) return { error: 'This patient is no longer waiting. Refresh the page.' }
  const { error } = await db.from('patient_conditions').update({ tries: Math.min(20, r.tries + 1), last_try_at: new Date().toISOString() }).eq('id', id).eq('status', 'waiting').eq('tries', r.tries)
  if (error) return { error: friendly(error) }
  revalidatePath('/patient-conditions', 'layout')
  return { ok: r.tries === 0 ? 'Saved. Now send one WhatsApp message.' : r.tries === 1 ? 'Saved. Try once more later.' : 'Saved. That was the last try.' }
}

export async function clearWarning(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const { error } = await (await createClient()).from('patient_conditions').update({ cleared_at: new Date().toISOString(), cleared_by: me.id }).eq('id', String(f.get('id'))).is('cleared_at', null)
  if (error) return { error: friendly(error) }
  revalidatePath('/patient-conditions', 'layout')
  return { ok: 'Cleared. They can order now.' }
}

export async function saveWarningSigns(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const signs = [...new Set(String(f.get('signs') ?? '').split('\n').map((s) => s.trim()).filter(Boolean))]
  if (signs.length > 30 || signs.some((s) => s.length > 150)) return { error: 'At most 30 lines, each up to 150 letters.' }
  const { error } = await (await createClient()).from('care_rules').update({ warning_signs: signs, updated_at: new Date().toISOString(), updated_by: me.id }).eq('id', 1)
  if (error) return { error: friendly(error) }
  revalidatePath('/patient-conditions')
  return { ok: signs.length ? 'Saved. Patients now see this list.' : 'Saved. The safety check is off.' }
}

export async function saveDietPlan(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }
  const customerId = String(f.get('customer_id')), title = String(f.get('title') ?? '').trim().slice(0, 150)
  if (!title) return { error: 'Give the plan a title.' }
  const meals = ['Breakfast', 'Mid-morning', 'Lunch', 'Afternoon', 'Supper'].flatMap((time) => {
    const items = String(f.get(`meal:${time}`) ?? '').split('\n').map((s) => s.trim().slice(0, 200)).filter(Boolean)
    return items.length ? [{ time, name: '', items }] : []
  })
  if (!meals.length) return { error: 'Write at least one meal.' }
  const { error } = await (await createClient()).from('diet_plans').insert({ customer_id: customerId, created_by: me.id, created_by_name: me.full_name, title, notes: String(f.get('notes') ?? '').trim().slice(0, 2000) || null, meals })
  if (error) return { error: friendly(error) }
  revalidatePath(`/patient-conditions/${customerId}`)
  return { ok: 'Diet plan sent to the patient.' }
}
