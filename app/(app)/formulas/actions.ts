'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createFormula(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const name = String(f.get('name') ?? '').trim()
  const code = String(f.get('code') ?? '').trim()
  if (!name) return { error: 'Enter a formula name.' }
  if (!code) return { error: 'Enter a formula code.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('formulas').insert({
    name, code,
    description: String(f.get('description') ?? '').trim() || null,
    licence_holder: String(f.get('licence_holder') ?? 'Dr Githae').trim(),
    licence_terms: String(f.get('licence_terms') ?? '').trim() || null,
    royalty_rate: Number(f.get('royalty_rate') ?? 0),
    restricted: f.get('restricted') !== 'off',
    preparation_method: String(f.get('preparation_method') ?? '').trim() || null,
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/formulas')
  redirect(`/formulas/${data.id}`)
}

export async function updateFormula(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('formulas').update({
    name: String(f.get('name') ?? '').trim(),
    code: String(f.get('code') ?? '').trim(),
    description: String(f.get('description') ?? '').trim() || null,
    licence_holder: String(f.get('licence_holder') ?? '').trim(),
    licence_terms: String(f.get('licence_terms') ?? '').trim() || null,
    royalty_rate: Number(f.get('royalty_rate') ?? 0),
    restricted: f.get('restricted') === 'on',
    preparation_method: String(f.get('preparation_method') ?? '').trim() || null,
    status: String(f.get('status') ?? 'active'),
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/formulas/${id}`)
  revalidatePath('/formulas')
  return { ok: 'Saved.' }
}
