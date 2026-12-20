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
    customer_id: text('customer_id'),
    so_id: text('so_id') || null,
    category: text('category') || 'product',
    description: text('description'),
    priority: text('priority') || 'normal',
    assigned_to: text('assigned_to') || null,
    notes: text('notes'),
  }
}

export async function saveComplaint(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const v = read(f)
  if (!v.customer_id) return { error: 'Choose a customer.' }
  if (!v.description) return { error: 'Describe the complaint.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('complaints').update(v).eq('id', id)
    if (error) return { error: friendly(error) }
    revalidatePath(`/complaints/${id}`)
    revalidatePath('/complaints')
    return { ok: 'Saved.' }
  }
  const { data, error } = await supabase.from('complaints').insert(v).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/complaints')
  redirect(`/complaints/${data.id}`)
}

export async function resolveComplaint(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const resolution = String(f.get('resolution') ?? '').trim()
  if (!resolution) return { error: 'Enter how the complaint was resolved.' }
  const supabase = await createClient()
  const { error } = await supabase.from('complaints').update({
    status: 'resolved', resolution, resolved_at: new Date().toISOString(),
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/complaints/${id}`)
  revalidatePath('/complaints')
  return { ok: 'Complaint resolved.' }
}
