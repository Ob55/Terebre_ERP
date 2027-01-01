import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { age } from '@/lib/format'
import { GOALS } from '@/lib/goals'
import { CONDITIONS } from '@/lib/patient'
import { displayPhone } from '@/lib/phone'
import type { StartRequest } from './actions'

/** What the questions need: whose account this is, and the clinic-first list. */
export async function loadStart() {
  const me = await getProfile()
  if (!me || me.role !== 'customer' || !me.customer_id) redirect('/login')
  const db = createAdminClient()
  const [{ data: c }, { data: rules }, { data: open }] = await Promise.all([
    db.from('customers').select('full_name, phone, date_of_birth, onboarded_at').eq('id', me.customer_id).single(),
    db.from('care_rules').select('warning_signs').eq('id', 1).single(),
    db.from('patient_conditions').select('goals, conditions, feeling, medication, allergies, care_for, person_name, person_age, relationship, contact_by, contact_time')
      .eq('customer_id', me.customer_id).eq('status', 'waiting').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const goals = (open?.goals ?? []) as string[], conditions = (open?.conditions ?? []) as string[]
  const known = GOALS.map((g) => g.label as string)
  // Still waiting for a call: show what they said, so they change it and do not start again. Ticks of consent are asked afresh.
  const saved: Partial<StartRequest> = open ? {
    goals: goals.filter((g) => known.includes(g)), otherGoal: goals.find((g) => !known.includes(g)) ?? '', feeling: open.feeling, medication: open.medication ?? '', allergies: open.allergies ?? '',
    conditions: conditions.filter((x) => CONDITIONS.includes(x)), otherCondition: conditions.find((x) => !CONDITIONS.includes(x)) ?? '', careFor: open.care_for, personName: open.person_name ?? '',
    personAge: open.person_age === null ? '' : String(open.person_age), relationship: open.relationship ?? '', contactBy: open.contact_by, contactTime: open.contact_time ?? '',
  } : {}
  const years = age(c?.date_of_birth)
  return { first: (c?.full_name ?? '').split(' ')[0], phone: displayPhone(c?.phone), minor: years !== null && years < 18, signs: (rules?.warning_signs ?? []) as string[], onboarded: !!c?.onboarded_at, saved }
}
