'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

function read(f: FormData) {
  const text = (k: string) => String(f.get(k) ?? '').trim() || null
  return {
    full_name: text('full_name'),
    phone: text('phone'),
    email: text('email'),
    type: text('type') || 'rider',
    notes: text('notes'),
  }
}

export async function saveRider(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const v = read(f)
  if (!v.full_name) return { error: 'Enter the rider name.' }
  if (!v.phone) return { error: 'Enter a phone number.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('riders').update({ ...v, active: f.get('active') === 'on' }).eq('id', id)
    if (error) return { error: friendly(error) }
    revalidatePath(`/riders/${id}`)
    revalidatePath('/riders')
    return { ok: 'Saved.' }
  }
  const { data, error } = await supabase.from('riders').insert(v).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/riders')
  redirect(`/riders/${data.id}`)
}
