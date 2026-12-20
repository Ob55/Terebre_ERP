'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function addMeasurement(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('health_measurements').insert({
    customer_id: customerId,
    measurement_type: String(f.get('measurement_type')),
    value_numeric: f.get('value_numeric') ? Number(f.get('value_numeric')) : null,
    value_text: String(f.get('value_text') ?? '').trim() || null,
    unit: String(f.get('unit') ?? '').trim() || null,
    source: String(f.get('source') ?? 'manual'),
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Measurement recorded.' }
}

export async function recordCheckin(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('health_checkins').upsert({
    customer_id: customerId,
    checkin_date: new Date().toISOString().slice(0, 10),
    mood: f.get('mood') ? Number(f.get('mood')) : null,
    energy: f.get('energy') ? Number(f.get('energy')) : null,
    sleep_hours: f.get('sleep_hours') ? Number(f.get('sleep_hours')) : null,
    water_glasses: f.get('water_glasses') ? Number(f.get('water_glasses')) : null,
    exercise_minutes: f.get('exercise_minutes') ? Number(f.get('exercise_minutes')) : null,
    supplements_taken: f.get('supplements_taken') === 'on',
    notes: String(f.get('notes') ?? '').trim() || null,
  }, { onConflict: 'customer_id,checkin_date' })
  if (error) return { error: friendly(error) }

  await supabase.from('health_profiles').update({ last_checkin_at: new Date().toISOString() }).eq('customer_id', customerId)
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Check-in recorded.' }
}

export async function addCareNote(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const content = String(f.get('content') ?? '').trim()
  if (!content) return { error: 'Enter the care note.' }

  const supabase = await createClient()
  const { error } = await supabase.from('care_notes').insert({
    customer_id: customerId,
    author_id: me.id,
    author_role: String(f.get('author_role') ?? 'herbalist'),
    note_type: String(f.get('note_type') ?? 'general'),
    content,
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Care note added.' }
}

export async function addLabResult(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const testName = String(f.get('test_name') ?? '').trim()
  if (!testName) return { error: 'Enter the test name.' }

  const supabase = await createClient()
  const { error } = await supabase.from('lab_results').insert({
    customer_id: customerId,
    lab_name: String(f.get('lab_name') ?? '').trim() || null,
    test_name: testName,
    result_value: String(f.get('result_value') ?? '').trim() || null,
    result_numeric: f.get('result_numeric') ? Number(f.get('result_numeric')) : null,
    unit: String(f.get('unit') ?? '').trim() || null,
    reference_range: String(f.get('reference_range') ?? '').trim() || null,
    status: String(f.get('status') ?? 'normal'),
    tested_at: String(f.get('tested_at')),
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Lab result added.' }
}

export async function reportAdverseEvent(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const description = String(f.get('description') ?? '').trim()
  if (!description) return { error: 'Describe the adverse event.' }

  const supabase = await createClient()
  const { error } = await supabase.from('adverse_events').insert({
    customer_id: customerId,
    product_id: String(f.get('product_id') ?? '') || null,
    description,
    severity: String(f.get('severity') ?? 'mild'),
    action_taken: String(f.get('action_taken') ?? '').trim() || null,
    refills_paused: f.get('refills_paused') === 'on',
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Adverse event reported.' }
}

export async function recordWellnessScore(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const score = Number(f.get('score'))
  if (isNaN(score) || score < 0 || score > 100) return { error: 'Score must be between 0 and 100.' }

  const supabase = await createClient()
  const { error } = await supabase.from('wellness_scores').insert({
    customer_id: customerId,
    score,
    assessed_by: me.id,
  })
  if (error) return { error: friendly(error) }

  await supabase.from('customers').update({ wellness_score: score, last_wellness_date: new Date().toISOString().slice(0, 10) }).eq('id', customerId)
  await supabase.from('health_profiles').update({ wellness_score: score }).eq('customer_id', customerId)
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Wellness score recorded.' }
}

export async function createActionPlan(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead', 'care')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const title = String(f.get('title') ?? '').trim()
  if (!title) return { error: 'Enter a title for the action plan.' }

  const goalsRaw = String(f.get('goals') ?? '').trim()
  const goals = goalsRaw ? goalsRaw.split('\n').map(g => g.trim()).filter(Boolean) : []

  const supabase = await createClient()
  const { error } = await supabase.from('action_plans').insert({
    customer_id: customerId,
    title,
    goals,
    diet_guidance: String(f.get('diet_guidance') ?? '').trim() || null,
    exercise: String(f.get('exercise') ?? '').trim() || null,
    review_date: String(f.get('review_date') ?? '').trim() || null,
    created_by: me.id,
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Action plan created.' }
}

export async function createHealthProfile(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customerId = String(f.get('customer_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('health_profiles').insert({
    customer_id: customerId,
    height_cm: f.get('height_cm') ? Number(f.get('height_cm')) : null,
    weight_kg: f.get('weight_kg') ? Number(f.get('weight_kg')) : null,
    blood_type: String(f.get('blood_type') ?? '').trim() || null,
    emergency_contact_name: String(f.get('emergency_contact_name') ?? '').trim() || null,
    emergency_contact_phone: String(f.get('emergency_contact_phone') ?? '').trim() || null,
    consent_health: f.get('consent_health') === 'on',
    consent_health_at: f.get('consent_health') === 'on' ? new Date().toISOString() : null,
    consent_marketing: f.get('consent_marketing') === 'on',
    consent_marketing_at: f.get('consent_marketing') === 'on' ? new Date().toISOString() : null,
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/health/${customerId}`)
  return { ok: 'Health profile created.' }
}

