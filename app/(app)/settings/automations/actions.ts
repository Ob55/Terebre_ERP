'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function toggleAutomation(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const active = f.get('active') === 'true'
  const supabase = await createClient()
  const { error } = await supabase.from('automations').update({ active }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/automations')
  return { ok: active ? 'Automation enabled.' : 'Automation disabled.' }
}

export async function updateAutomation(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const template_id = String(f.get('template_id') ?? '') || null
  const supabase = await createClient()
  const { error } = await supabase.from('automations').update({ template_id }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/automations')
  return { ok: 'Saved.' }
}
