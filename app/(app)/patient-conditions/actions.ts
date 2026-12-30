'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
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
  revalidatePath('/patient-conditions')
  revalidatePath('/dashboard')
  return { ok: 'Marked as called.' }
}
