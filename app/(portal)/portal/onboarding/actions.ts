'use server'

import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export type OnboardingData = {
  weight_kg: number | null
  weight_target_kg: number | null
  height_cm: number | null
  conditions: string[]
  allergies: string[]
  current_medications: string[]
  family_history: string[]
  wellness_goals: string
  consent_health: boolean
  consent_marketing: boolean
  consent_reviews?: boolean
  referral_source?: string
}

export async function submitOnboarding(data: OnboardingData) {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') return { error: 'Not signed in.' }
  const cid = profile.customer_id!

  const db = createAdminClient()

  const bmi = data.weight_kg && data.height_cm
    ? Math.round((data.weight_kg / ((data.height_cm / 100) ** 2)) * 10) / 10
    : null

  const hpRow: Record<string, unknown> = {
    customer_id: cid,
    weight_kg: data.weight_kg,
    weight_target_kg: data.weight_target_kg,
    height_cm: data.height_cm,
    bmi,
    conditions: data.conditions,
    allergies: data.allergies,
    current_medications: data.current_medications,
    family_history: data.family_history,
    wellness_goals: data.wellness_goals,
    consent_health: data.consent_health,
    consent_health_at: data.consent_health ? new Date().toISOString() : null,
    consent_marketing: data.consent_marketing,
    consent_marketing_at: data.consent_marketing ? new Date().toISOString() : null,
    consent_account: true,
    consent_account_at: new Date().toISOString(),
  }
  if (data.consent_reviews !== undefined) {
    hpRow.consent_reviews = data.consent_reviews
    hpRow.consent_reviews_at = data.consent_reviews ? new Date().toISOString() : null
  }

  const { error: hpErr } = await db.from('health_profiles').upsert(hpRow, { onConflict: 'customer_id' })

  if (hpErr) return { error: hpErr.message }

  const custUpdate: Record<string, unknown> = { onboarded_at: new Date().toISOString() }
  if (data.referral_source) custUpdate.referral_source = data.referral_source

  const { error: cErr } = await db.from('customers')
    .update(custUpdate)
    .eq('id', cid)

  if (cErr) return { error: cErr.message }

  return { ok: true }
}
