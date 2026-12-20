'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { isKenyanMobile, normalizePhone } from '@/lib/phone'
import type { ActionState } from '@/lib/types'

const TYPES = ['individual', 'retailer', 'clinic', 'other']
const SOURCES = ['friend_family', 'existing_customer', 'staff', 'agent', 'event', 'whatsapp', 'social_media', 'radio_tv', 'label_qr', 'clinic', 'employer', 'search', 'other']
const GENDERS = ['male', 'female', 'other', 'prefer_not_to_say']
const CHANNELS = ['sms', 'whatsapp', 'call', 'email']
const INTRODUCER_TYPES = ['none', 'customer', 'staff', 'agent', 'other']

function fields(f: FormData) {
  const type = String(f.get('type') ?? 'individual')
  const source = String(f.get('source') ?? '')
  const gender = String(f.get('gender') ?? '')
  const dob = String(f.get('date_of_birth') ?? '').trim()
  const channel = String(f.get('contact_channel') ?? '')
  const introType = String(f.get('introducer_type') ?? 'none')
  return {
    full_name: String(f.get('full_name') ?? '').trim().replace(/\s+/g, ' '),
    phone: normalizePhone(String(f.get('phone') ?? '')),
    email: String(f.get('email') ?? '').trim() || null,
    location: String(f.get('location') ?? '').trim() || null,
    type: TYPES.includes(type) ? type : 'individual',
    notes: String(f.get('notes') ?? '').trim() || null,
    source: SOURCES.includes(source) ? source : null,
    gender: GENDERS.includes(gender) ? gender : null,
    date_of_birth: dob || null,
    county: String(f.get('county') ?? '').trim() || null,
    town: String(f.get('town') ?? '').trim() || null,
    contact_channel: CHANNELS.includes(channel) ? channel : null,
    introducer_type: INTRODUCER_TYPES.includes(introType) ? (introType === 'none' ? null : introType) : null,
    introducer_name: String(f.get('introducer_name') ?? '').trim() || null,
    introducer_phone: String(f.get('introducer_phone') ?? '').trim() || null,
  }
}

function validate(c: ReturnType<typeof fields>) {
  if (!c.full_name) return 'Enter the customer’s full name.'
  if (!isKenyanMobile(c.phone)) return 'Enter the M-Pesa phone number, e.g. 07XX XXX XXX.'
  if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) return 'That email address does not look right.'
  return null
}

export async function createCustomer(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const c = fields(f)
  const err = validate(c)
  if (err) return { error: err }

  const supabase = await createClient()
  // SOP: search by phone first to avoid duplicate accounts.
  if (f.get('allow_duplicate') !== 'on') {
    const { data: dup } = await supabase.from('customers').select('id, full_name, customer_no')
      .eq('phone', c.phone).limit(1).maybeSingle()
    if (dup) {
      return {
        error: 'A customer with this phone number already exists.',
        dup: { id: dup.id, label: `${dup.full_name} (${dup.customer_no})` },
      }
    }
  }

  const m = readManual(f)
  const { data, error } = await supabase.from('customers')
    .insert({ ...c, is_manual: m.is_manual, manual_reason: m.manual_reason, ...(m.txn_date && { txn_date: m.txn_date }) })
    .select('id').single()
  if (error) return { error: friendly(error) }

  revalidatePath('/customers')
  redirect(f.get('return_to') === 'order' ? `/sales-orders/new?customer=${data.id}` : `/customers/${data.id}?created=1`)
}

export async function updateCustomer(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const c = fields(f)
  const err = validate(c)
  if (err) return { error: err }

  const supabase = await createClient()
  const { error } = await supabase.from('customers').update({ ...c, active: f.get('active') === 'on' }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/customers/${id}`)
  revalidatePath('/customers')
  return { ok: 'Saved.' }
}

export async function logActivity(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const customerId = String(f.get('customer_id'))
  const subject = String(f.get('subject') ?? '').trim()
  if (!subject) return { error: 'Enter a subject.' }
  const followUp = String(f.get('follow_up_date') ?? '').trim()

  const supabase = await createClient()
  const { error } = await supabase.from('crm_activities').insert({
    customer_id: customerId,
    activity_type: String(f.get('activity_type') ?? 'note'),
    subject,
    body: String(f.get('body') ?? '').trim() || null,
    outcome: String(f.get('outcome') ?? '').trim() || null,
    follow_up_date: followUp || null,
    created_by: me.id,
  })
  if (error) return { error: friendly(error) }
  revalidatePath(`/customers/${customerId}`)
  return { ok: 'Activity logged.' }
}
