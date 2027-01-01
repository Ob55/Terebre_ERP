'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { age } from '@/lib/format'
import { CONTACT_BY, CONTACT_TIMES, GOALS } from '@/lib/goals'
import { CONDITIONS, FEELING_MAX, MEDICATION_MAX } from '@/lib/patient'

export type StartRequest = {
  goals: string[]; otherGoal: string
  careFor: 'me' | 'other'; personName: string; personAge: string; relationship: string; agreed: boolean
  feeling: string; conditions: string[]; otherCondition: string; medication: string; allergies: string
  height: string; weight: string; target: string
  signs: string[]; contactBy: string; contactTime: string; consent: boolean; marketing: boolean
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const between = (v: unknown, min: number, max: number) => { const n = Number(v); return text(v, 10) && n >= min && n <= max ? Math.round(n * 10) / 10 : null }

/** Steps 1 to 3 of the journey: saved as one request, which puts the customer on the care team's call list. */
export async function sendStart(r: StartRequest): Promise<{ error: string } | { clinicFirst: boolean }> {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { error: me }
  const cid = me.customer_id!, db = createAdminClient()
  const [{ data: customer }, { data: rules }] = await Promise.all([
    db.from('customers').select('full_name, date_of_birth').eq('id', cid).single(),
    db.from('care_rules').select('warning_signs').eq('id', 1).single(),
  ])
  if (!customer) return { error: 'Something went wrong. Try again.' }

  const other = text(r?.otherGoal, 100)
  const goals = [...GOALS.map((g) => g.label as string).filter((g) => list(r?.goals).includes(g)), ...(other ? [other] : [])]
  if (!goals.length) return { error: 'Choose at least one goal.' }
  const someone = r.careFor === 'other'
  const personName = text(r.personName, 150), personAge = someone ? Number(text(r.personAge, 3) || NaN) : age(customer.date_of_birth)
  if (someone && !personName) return { error: 'Enter the name of the person you care for.' }
  if (someone && !(Number.isInteger(personAge) && personAge! >= 0 && personAge! <= 120)) return { error: 'Enter their age in years.' }
  const child = personAge !== null && personAge < 18
  if ((someone || child) && r.agreed !== true) return { error: child ? 'A parent or guardian must agree first.' : 'They must agree before you share their health details.' }
  const feeling = text(r.feeling, FEELING_MAX)
  if (feeling.length < 3) return { error: 'Tell us what is troubling you, in a few words.' }
  if (!Object.hasOwn(CONTACT_BY, r.contactBy) || !Object.hasOwn(CONTACT_TIMES, r.contactTime)) return { error: 'Choose how and when we should reach you.' }
  if (r.consent !== true) return { error: 'Tick the box so the care team may read this.' }

  const now = new Date().toISOString(), extra = text(r.otherCondition, 100)
  const conditions = [...CONDITIONS.filter((c) => list(r.conditions).includes(c)), ...(extra ? [extra] : [])]
  const signs = ((rules?.warning_signs ?? []) as string[]).filter((s) => list(r.signs).includes(s))
  const medication = text(r.medication, MEDICATION_MAX) || null, allergies = text(r.allergies, 500) || null
  // One open request at a time: a second press, or an edit before the call, replaces the one still waiting.
  const row = {
    goals, feeling, conditions, medication, allergies, consent_at: now,
    care_for: someone ? 'other' : 'me', person_name: someone ? personName : null, person_age: someone ? personAge : null,
    relationship: someone ? text(r.relationship, 60) || null : null, guardian_consent: child, contact_by: r.contactBy, contact_time: r.contactTime,
  }
  const { data: open } = await db.from('patient_conditions').select('id, warning_signs, cleared_at').eq('customer_id', cid).eq('status', 'waiting').order('created_at', { ascending: false }).limit(1).maybeSingle()
  // Warning signs already reported stay until the care team clears them; changing the answers does not remove them.
  const kept = open && !open.cleared_at ? [...new Set([...(open.warning_signs as string[]), ...signs])] : signs
  const flags = { warning_signs: kept, ...(signs.length && { cleared_at: null, cleared_by: null }) }
  const { error } = open
    ? await db.from('patient_conditions').update({ ...row, ...flags }).eq('id', open.id)
    : await db.from('patient_conditions').insert({ customer_id: cid, ...row, ...flags })
  if (error) { console.error('[portal start]', error.code); return { error: 'Could not save this. Try again.' } }

  // The customer's own profile, only when the care is for them. Blank answers never replace saved ones.
  const profile: Record<string, unknown> = { customer_id: cid, consent_marketing: r.marketing === true, consent_marketing_at: r.marketing === true ? now : null, consent_account: true, consent_account_at: now }
  if (!someone) {
    const height = between(r.height, 50, 250), weight = between(r.weight, 20, 300), target = between(r.target, 20, 300)
    Object.assign(profile, { wellness_goals: goals.join('; '), consent_health: true, consent_health_at: now })
    if (conditions.length) profile.conditions = conditions
    if (medication) profile.current_medications = medication.split(/[,\n]/).map((m) => m.trim()).filter(Boolean)
    if (allergies) profile.allergies = allergies.split(/[,\n]/).map((a) => a.trim()).filter(Boolean)
    if (height) profile.height_cm = height
    if (weight) profile.weight_kg = weight
    if (target) profile.weight_target_kg = target
    if (height && weight) profile.bmi = Math.min(999, Math.round((weight / (height / 100) ** 2) * 10) / 10)
  }
  const { error: pErr } = await db.from('health_profiles').upsert(profile, { onConflict: 'customer_id' })
  if (pErr) console.error('[portal start] profile', pErr.code)           // the request itself is saved
  await db.from('customers').update({ onboarded_at: now }).eq('id', cid).is('onboarded_at', null)

  // No health details in the alert: it goes to every admin and lead.
  const { error: nErr } = await db.rpc('notify_staff', {
    p_title: signs.length ? `${customer.full_name} ticked a warning sign` : `${customer.full_name} is waiting for a ${r.contactBy === 'whatsapp' ? 'WhatsApp' : 'call'}`,
    p_body: signs.length ? 'Refer them to a clinic first. They cannot order until you clear it.' : `${CONTACT_TIMES[r.contactTime as keyof typeof CONTACT_TIMES]}. Contact them within 1 working day.`,
    p_link: `/patient-conditions/${cid}`,
  })
  if (nErr) console.error('[portal start] staff alert', nErr.message)
  revalidatePath('/portal', 'layout')
  return { clinicFirst: kept.length > 0 }
}

/** "Later": opens the portal without saving any answer. */
export async function skipStart() {
  const me = await assertRole('customer')
  if (typeof me === 'string') return
  await createAdminClient().from('customers').update({ onboarded_at: new Date().toISOString() }).eq('id', me.customer_id!).is('onboarded_at', null)
  revalidatePath('/portal', 'layout')
}
