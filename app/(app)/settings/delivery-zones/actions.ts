'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function saveZone(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const name = String(f.get('name') ?? '').trim()
  const fee = Number(f.get('fee') || 0)
  const estimated_days = Number(f.get('estimated_days') || 1)
  if (!name) return { error: 'Enter the zone name.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('delivery_zones').update({ name, fee, estimated_days, active: f.get('active') === 'on' }).eq('id', id)
    if (error) return { error: friendly(error) }
  } else {
    const { error } = await supabase.from('delivery_zones').insert({ name, fee, estimated_days })
    if (error) return { error: friendly(error) }
  }
  revalidatePath('/settings/delivery-zones')
  return { ok: 'Saved.' }
}

export async function deleteZone(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('delivery_zones').delete().eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/delivery-zones')
  return { ok: 'Deleted.' }
}
