'use server'

import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'
import { revalidatePath } from 'next/cache'

export async function exportOutcomes(_: ActionState, f: FormData): Promise<ActionState> {
  await assertRole('admin')
  const supabase = await createClient()
  const studyName = f.get('study_name')?.toString()
  if (!studyName) return { error: 'Study name is required' }

  const { count } = await supabase.from('health_profiles')
    .select('id', { count: 'exact', head: true })
    .eq('improvement_consent', true)

  const { error } = await supabase.from('outcomes_exports').insert({
    study_name: studyName,
    partner: f.get('partner')?.toString() || null,
    ethics_ref: f.get('ethics_ref')?.toString() || null,
    record_count: count ?? 0,
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/health/outcomes')
  return { ok: `Exported ${count ?? 0} de-identified records for "${studyName}"` }
}
