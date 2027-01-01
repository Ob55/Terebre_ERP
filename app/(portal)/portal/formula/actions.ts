'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import type { ActionState } from '@/lib/types'

/** A patient asks for a blend made for them. It lands in Formulation requests. */
export async function askFormula(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { error: me }
  const text = (k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max) || null
  const description = text('description', 1000), pregnancy = text('pregnancy', 20)
  if (!description || description.length < 3) return { error: 'Tell us what you need help with.' }
  if (!pregnancy || !['No', 'Yes', 'Not applicable'].includes(pregnancy)) return { error: 'Answer the pregnancy question.' }
  if (f.get('consent') !== 'on') return { error: 'Tick the box so the care team may read this.' }

  const db = createAdminClient()
  const { data: open } = await db.from('formulation_requests').select('request_no').eq('customer_id', me.customer_id!).in('status', ['pending', 'under_review', 'proposal_sent']).limit(1).maybeSingle()
  if (open) return { error: `You already have request ${open.request_no}. We will contact you about it.` }
  const { data, error } = await db.from('formulation_requests').insert({
    customer_id: me.customer_id, requested_by: me.id, description, current_medicines: text('medicines', 1000), health_conditions: text('conditions', 500), allergies: text('allergies', 500),
    consent_given: true, consent_at: new Date().toISOString(), notes: `Sent from the patient portal. Pregnant, trying to conceive or breastfeeding: ${pregnancy}.`,
  }).select('id, request_no').single()
  if (error) { console.error('[portal formula]', error.code); return { error: 'Could not send this. Try again.' } }
  const { error: nErr } = await db.rpc('notify_staff', { p_title: `New formula request ${data.request_no}`, p_body: `${me.full_name} asked for a custom formula. Contact them within 3 working days.`, p_link: `/formulation-requests/${data.id}` })
  if (nErr) console.error('[portal formula] staff alert', nErr.message)
  revalidatePath('/portal/formula')
  return { ok: `Sent. Your request number is ${data.request_no}.` }
}
