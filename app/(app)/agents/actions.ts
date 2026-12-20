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
    agent_code: text('agent_code'),
    territory: text('territory'),
    commission_rate: Number(f.get('commission_rate') || 10),
    commission_type: text('commission_type') || 'percentage',
    consignment_limit: Number(f.get('consignment_limit') || 0),
    notes: text('notes'),
  }
}

export async function saveAgent(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const v = read(f)
  if (!v.full_name) return { error: 'Enter the agent name.' }
  if (!v.phone) return { error: 'Enter a phone number.' }
  if (!v.agent_code) return { error: 'Enter an agent code.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('agents').update({
      ...v, status: (f.get('status') as string) || 'active',
    }).eq('id', id)
    if (error) return { error: friendly(error) }
    revalidatePath(`/agents/${id}`)
    revalidatePath('/agents')
    return { ok: 'Saved.' }
  }
  const { data, error } = await supabase.from('agents').insert(v).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/agents')
  redirect(`/agents/${data.id}`)
}
