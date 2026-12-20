'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createChallenge(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const name = String(f.get('name') ?? '').trim()
  if (!name) return { error: 'Enter a challenge name.' }
  const startDate = String(f.get('start_date'))
  const endDate = String(f.get('end_date'))
  if (!startDate || !endDate) return { error: 'Set the start and end dates.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('challenges').insert({
    name,
    description: String(f.get('description') ?? '').trim() || null,
    points_reward: Number(f.get('points_reward') ?? 0),
    start_date: startDate,
    end_date: endDate,
    goal_type: String(f.get('goal_type') ?? 'checkin_streak'),
    goal_value: Number(f.get('goal_value') ?? 1),
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/challenges')
  redirect(`/challenges/${data.id}`)
}

export async function updateChallenge(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('challenges').update({
    name: String(f.get('name') ?? '').trim(),
    description: String(f.get('description') ?? '').trim() || null,
    points_reward: Number(f.get('points_reward') ?? 0),
    start_date: String(f.get('start_date')),
    end_date: String(f.get('end_date')),
    goal_type: String(f.get('goal_type')),
    goal_value: Number(f.get('goal_value') ?? 1),
    active: f.get('active') === 'on',
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/challenges/${id}`)
  revalidatePath('/challenges')
  return { ok: 'Saved.' }
}
