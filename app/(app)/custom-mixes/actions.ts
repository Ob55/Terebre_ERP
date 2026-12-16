'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function saveMix(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id') ?? '') || null
  const ingredients = f.getAll('ing_name').map(String)
  const qtys = f.getAll('ing_qty').map(String)
  const units = f.getAll('ing_unit').map(String)
  const recipe_lines = ingredients
    .map((name, i) => ({ ingredient: name.trim(), qty: qtys[i]?.trim() ?? '', unit: units[i]?.trim() ?? '' }))
    .filter((l) => l.ingredient)
  const price = String(f.get('default_price') ?? '').trim()
  const row = {
    name: String(f.get('name') ?? '').trim(),
    customer_id: String(f.get('customer_id') ?? '') || null,
    recipe_text: String(f.get('recipe_text') ?? '').trim() || null,
    recipe_lines,
    formulator: String(f.get('formulator') ?? '').trim() || 'Dr. Jack Githae',
    default_price: price ? Number(price) : null,
    active: f.get('active') === 'on',
  }
  if (!row.name) return { error: 'Give the mix a name.' }
  if (!row.recipe_text && recipe_lines.length === 0) return { error: 'Add the formulation: notes or ingredient lines.' }
  if (row.default_price !== null && (Number.isNaN(row.default_price) || row.default_price < 0)) {
    return { error: 'The price must be zero or more.' }
  }

  const supabase = await createClient()
  const { data, error } = id
    ? await supabase.from('custom_mixes').update(row).eq('id', id).select('id').single()
    : await supabase.from('custom_mixes').insert(row).select('id').single()
  if (error) return { error: friendly(error) }

  revalidatePath('/custom-mixes')
  if (!id) redirect(`/custom-mixes/${data.id}`)
  revalidatePath(`/custom-mixes/${id}`)
  return { ok: 'Saved.' }
}
