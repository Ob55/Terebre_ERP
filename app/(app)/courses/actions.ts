'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createCourse(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const title = String(f.get('title') ?? '').trim()
  if (!title) return { error: 'Enter a course title.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('courses').insert({
    title,
    description: String(f.get('description') ?? '').trim() || null,
    price: Number(f.get('price') ?? 0),
    duration_weeks: Number(f.get('duration_weeks') ?? 4),
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/courses')
  redirect(`/courses/${data.id}`)
}

export async function updateCourse(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('courses').update({
    title: String(f.get('title') ?? '').trim(),
    description: String(f.get('description') ?? '').trim() || null,
    price: Number(f.get('price') ?? 0),
    duration_weeks: Number(f.get('duration_weeks') ?? 4),
    status: String(f.get('status') ?? 'draft'),
    active: f.get('active') === 'on',
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/courses/${id}`)
  revalidatePath('/courses')
  return { ok: 'Saved.' }
}

export async function addCourseLesson(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const courseId = String(f.get('course_id'))
  const title = String(f.get('title') ?? '').trim()
  if (!title) return { error: 'Enter a lesson title.' }

  const supabase = await createClient()
  const { error } = await supabase.from('course_lessons').insert({
    course_id: courseId,
    week_number: Number(f.get('week_number') ?? 1),
    title,
    content: String(f.get('content') ?? '').trim(),
    video_url: String(f.get('video_url') ?? '').trim() || null,
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/courses/${courseId}`)
  return { ok: 'Lesson added.' }
}
