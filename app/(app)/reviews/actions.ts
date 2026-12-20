'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function moderateReview(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const action = String(f.get('action'))
  const supabase = await createClient()

  const updates: Record<string, unknown> = {
    moderated_by: me.id,
    moderated_at: new Date().toISOString(),
  }

  if (action === 'approve') {
    updates.status = 'approved'
    updates.display_on_portal = true
  } else if (action === 'reject') {
    updates.status = 'rejected'
    updates.display_on_portal = false
  } else if (action === 'flag') {
    updates.status = 'flagged'
    updates.display_on_portal = false
  }

  const { error } = await supabase.from('reviews').update(updates).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/reviews')
  return { ok: `Review ${action}d.` }
}
