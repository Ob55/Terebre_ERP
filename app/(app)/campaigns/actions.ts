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
    name: text('name'),
    channel: text('channel') || 'sms',
    kind: text('kind') || 'marketing',
    offer_id: text('offer_id') || null,
    audience_filter: JSON.parse(String(f.get('audience_filter') || '{}')),
    scheduled_at: text('scheduled_at') ? new Date(text('scheduled_at')!).toISOString() : null,
    message_body: text('message_body'),
    notes: text('notes'),
  }
}

export async function saveCampaign(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const v = read(f)
  if (!v.name) return { error: 'Enter a campaign name.' }
  if (!v.message_body) return { error: 'Enter the message body.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()

  const countQ = await supabase.from('customers').select('id', { count: 'exact', head: true }).eq('active', true)
  const audience_size = countQ.count ?? 0

  if (id) {
    const { error } = await supabase.from('campaigns').update({ ...v, audience_size }).eq('id', id)
    if (error) return { error: friendly(error) }
    revalidatePath(`/campaigns/${id}`)
    revalidatePath('/campaigns')
    return { ok: 'Campaign saved.' }
  }
  const { data, error } = await supabase.from('campaigns')
    .insert({ ...v, audience_size, drafted_by: me.id, status: 'draft' }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/campaigns')
  redirect(`/campaigns/${data.id}`)
}

export async function approveCampaign(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('campaigns')
    .update({ status: 'approved', approved_by: me.id }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/campaigns/${id}`)
  revalidatePath('/campaigns')
  return { ok: 'Campaign approved.' }
}

export async function cancelCampaign(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('campaigns').update({ status: 'cancelled' }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/campaigns/${id}`)
  revalidatePath('/campaigns')
  return { ok: 'Campaign cancelled.' }
}
