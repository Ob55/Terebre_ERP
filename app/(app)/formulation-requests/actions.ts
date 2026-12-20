'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createFormulationRequest(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const customer_id = String(f.get('customer_id') ?? '')
  if (!customer_id) return { error: 'Choose a customer.' }
  const description = String(f.get('description') ?? '').trim()
  if (!description) return { error: 'Describe what the customer needs.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('formulation_requests').insert({
    customer_id,
    requested_by: me.id,
    description,
    current_medicines: String(f.get('current_medicines') ?? '').trim() || null,
    health_conditions: String(f.get('health_conditions') ?? '').trim() || null,
    allergies: String(f.get('allergies') ?? '').trim() || null,
    consent_given: f.get('consent_given') === 'on',
    consent_at: f.get('consent_given') === 'on' ? new Date().toISOString() : null,
    notes: String(f.get('notes') ?? '').trim() || null,
  }).select('id').single()

  if (error) return { error: friendly(error) }
  revalidatePath('/formulation-requests')
  redirect(`/formulation-requests/${data.id}`)
}

export async function updateFormulationRequest(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('formulation_requests').update({
    description: String(f.get('description') ?? '').trim(),
    current_medicines: String(f.get('current_medicines') ?? '').trim() || null,
    health_conditions: String(f.get('health_conditions') ?? '').trim() || null,
    allergies: String(f.get('allergies') ?? '').trim() || null,
    notes: String(f.get('notes') ?? '').trim() || null,
  }).eq('id', id)

  if (error) return { error: friendly(error) }
  revalidatePath(`/formulation-requests/${id}`)
  revalidatePath('/formulation-requests')
  return { ok: 'Saved.' }
}

export async function sendProposal(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const proposal_text = String(f.get('proposal_text') ?? '').trim()
  if (!proposal_text) return { error: 'Write a proposal before sending.' }

  const supabase = await createClient()
  const { error } = await supabase.from('formulation_requests').update({
    proposal_text,
    proposed_at: new Date().toISOString(),
    proposed_by: me.id,
    status: 'proposal_sent',
  }).eq('id', id)

  if (error) return { error: friendly(error) }
  revalidatePath(`/formulation-requests/${id}`)
  revalidatePath('/formulation-requests')
  return { ok: 'Proposal sent.' }
}

export async function updateRequestStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id'))
  const status = String(f.get('status'))
  const valid = ['pending', 'under_review', 'proposal_sent', 'accepted', 'declined', 'cancelled']
  if (!valid.includes(status)) return { error: 'Invalid status.' }

  const supabase = await createClient()
  const { error } = await supabase.from('formulation_requests').update({ status }).eq('id', id)
  if (error) return { error: friendly(error) }

  revalidatePath(`/formulation-requests/${id}`)
  revalidatePath('/formulation-requests')
  return { ok: `Status updated to ${status.replace('_', ' ')}.` }
}
