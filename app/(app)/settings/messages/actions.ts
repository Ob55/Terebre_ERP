'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function updateTemplate(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const body_template = String(f.get('body_template') ?? '').trim()
  const subject = String(f.get('subject') ?? '').trim() || null
  const active = f.get('active') === 'on'
  if (!body_template) return { error: 'Template body cannot be empty.' }
  const supabase = await createClient()
  const { error } = await supabase.from('message_templates').update({ body_template, subject, active }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/messages')
  return { ok: 'Template saved.' }
}
