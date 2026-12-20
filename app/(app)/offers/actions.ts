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
    code: text('code')?.toUpperCase() ?? null,
    name: text('name'),
    type: text('type') || 'percent',
    value: Number(f.get('value') || 0),
    min_order: Number(f.get('min_order') || 0),
    max_discount: f.get('max_discount') ? Number(f.get('max_discount')) : null,
    audience: text('audience') || 'all',
    usage_limit: f.get('usage_limit') ? Number(f.get('usage_limit')) : null,
    starts_at: text('starts_at') ? new Date(text('starts_at')!).toISOString() : null,
    ends_at: text('ends_at') ? new Date(text('ends_at')!).toISOString() : null,
    notes: text('notes'),
  }
}

export async function saveOffer(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const v = read(f)
  if (!v.code) return { error: 'Enter an offer code.' }
  if (!v.name) return { error: 'Enter a name.' }
  if (v.value <= 0) return { error: 'Value must be greater than 0.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('offers').update({ ...v, active: f.get('active') === 'on' }).eq('id', id)
    if (error) return { error: friendly(error) }
    revalidatePath(`/offers/${id}`)
    revalidatePath('/offers')
    return { ok: 'Saved.' }
  }
  const { data, error } = await supabase.from('offers').insert(v).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/offers')
  redirect(`/offers/${data.id}`)
}
