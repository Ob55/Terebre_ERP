'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createPath(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const name = String(f.get('name') ?? '').trim()
  if (!name) return { error: 'Enter a path name.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('lesson_paths').insert({
    name,
    description: String(f.get('description') ?? '').trim() || null,
    duration_days: Number(f.get('duration_days') ?? 90),
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/lessons')
  redirect(`/lessons/${data.id}`)
}

export async function updatePath(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('lesson_paths').update({
    name: String(f.get('name') ?? '').trim(),
    description: String(f.get('description') ?? '').trim() || null,
    duration_days: Number(f.get('duration_days') ?? 90),
    active: f.get('active') === 'on',
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/lessons/${id}`)
  revalidatePath('/lessons')
  return { ok: 'Saved.' }
}

export async function addLesson(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const pathId = String(f.get('path_id'))
  const title = String(f.get('title') ?? '').trim()
  if (!title) return { error: 'Enter a lesson title.' }

  const supabase = await createClient()
  const { error } = await supabase.from('lessons').insert({
    path_id: pathId,
    day_number: Number(f.get('day_number') ?? 1),
    title,
    content: String(f.get('content') ?? '').trim(),
    media_url: String(f.get('media_url') ?? '').trim() || null,
  })
  if (error) return { error: friendly(error) }

  await supabase.rpc('', {}).catch(() => {})
  const { count } = await supabase.from('lessons').select('id', { count: 'exact', head: true }).eq('path_id', pathId)
  await supabase.from('lesson_paths').update({ lessons_count: count ?? 0 }).eq('id', pathId)

  revalidatePath(`/lessons/${pathId}`)
  return { ok: 'Lesson added.' }
}

export async function deleteLesson(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const pathId = String(f.get('path_id'))
  const supabase = await createClient()
  await supabase.from('lessons').delete().eq('id', id)

  const { count } = await supabase.from('lessons').select('id', { count: 'exact', head: true }).eq('path_id', pathId)
  await supabase.from('lesson_paths').update({ lessons_count: count ?? 0 }).eq('id', pathId)

  revalidatePath(`/lessons/${pathId}`)
  return { ok: 'Lesson deleted.' }
}
