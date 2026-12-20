'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function markFollowUpDone(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('crm_activities').update({ follow_up_done: true }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/follow-ups')
  return { ok: 'Done.' }
}
