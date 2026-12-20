'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

const MODES = ['in_person_nyeri', 'in_person_nairobi', 'phone', 'video'] as const
const STATUSES = ['booked', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'] as const

export async function createAppointment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customer_id = String(f.get('customer_id') ?? '')
  if (!customer_id) return { error: 'Choose a customer.' }
  const scheduled_date = String(f.get('scheduled_date') ?? '')
  const scheduled_time = String(f.get('scheduled_time') ?? '')
  if (!scheduled_date || !scheduled_time) return { error: 'Pick a date and time.' }

  const mode = String(f.get('mode') ?? 'in_person_nyeri')
  if (!MODES.includes(mode as typeof MODES[number])) return { error: 'Invalid mode.' }

  const scheduled_at = `${scheduled_date}T${scheduled_time}:00+03:00`

  const supabase = await createClient()
  const { data, error } = await supabase.from('appointments').insert({
    customer_id,
    booked_by: me.id,
    practitioner: String(f.get('practitioner') ?? 'Dr Githae'),
    mode,
    scheduled_at,
    duration_min: Number(f.get('duration_min') || 30),
    notes: String(f.get('notes') ?? '').trim() || null,
    formulation_request_id: String(f.get('formulation_request_id') ?? '') || null,
  }).select('id').single()

  if (error) return { error: friendly(error) }
  revalidatePath('/appointments')
  redirect(`/appointments/${data.id}`)
}

export async function updateAppointment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const status = String(f.get('status') ?? '')
  if (!STATUSES.includes(status as typeof STATUSES[number])) return { error: 'Invalid status.' }

  const supabase = await createClient()
  const { error } = await supabase.from('appointments').update({ status }).eq('id', id)
  if (error) return { error: friendly(error) }

  revalidatePath(`/appointments/${id}`)
  revalidatePath('/appointments')
  return { ok: `Appointment ${status.replace('_', ' ')}.` }
}

export async function recordOutcome(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const outcome_notes = String(f.get('outcome_notes') ?? '').trim()
  if (!outcome_notes) return { error: 'Add outcome notes.' }

  const follow_up = String(f.get('follow_up_date') ?? '') || null

  const supabase = await createClient()
  const { error } = await supabase.from('appointments').update({
    outcome_notes,
    follow_up_date: follow_up,
    status: 'completed',
  }).eq('id', id)

  if (error) return { error: friendly(error) }
  revalidatePath(`/appointments/${id}`)
  revalidatePath('/appointments')
  return { ok: 'Outcome recorded.' }
}
