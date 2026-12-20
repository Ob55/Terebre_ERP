'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function upsertLabPartner(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const name = String(f.get('name') ?? '').trim()
  if (!name) return { error: 'Enter the lab name.' }

  const id = String(f.get('id') ?? '').trim()
  const record = {
    name,
    location: String(f.get('location') ?? '').trim() || null,
    phone: String(f.get('phone') ?? '').trim() || null,
    email: String(f.get('email') ?? '').trim() || null,
    home_collection: f.get('home_collection') === 'on',
    active: f.get('active') !== 'off',
  }

  const supabase = await createClient()
  const { error } = id
    ? await supabase.from('lab_partners').update(record).eq('id', id)
    : await supabase.from('lab_partners').insert(record)
  if (error) return { error: friendly(error) }
  revalidatePath('/settings/labs')
  return { ok: 'Saved.' }
}
