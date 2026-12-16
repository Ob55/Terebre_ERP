'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { normalizePhone } from '@/lib/phone'
import type { ActionState } from '@/lib/types'

function read(f: FormData) {
  const text = (k: string) => String(f.get(k) ?? '').trim() || null
  const terms = text('terms_days')
  return {
    name: text('name'), contact_person: text('contact_person'),
    phone: text('phone') ? normalizePhone(text('phone')!) : null, email: text('email'),
    kra_pin: text('kra_pin')?.toUpperCase() ?? null, address: text('address'), payment_details: text('payment_details'),
    terms_days: terms === null ? null : Number(terms),
  }
}

export async function saveSupplier(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const v = read(f)
  if (!v.name) return { error: 'Enter the supplier name.' }
  if (v.terms_days !== null && !(v.terms_days >= 0 && v.terms_days <= 365)) return { error: 'Payment terms must be 0–365 days.' }
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) return { error: 'Enter a valid email.' }
  const id = String(f.get('id') ?? '')
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('suppliers').update({ ...v, active: f.get('active') === 'on' }).eq('id', id)
    if (error) return { error: friendly(error) }
    revalidatePath(`/suppliers/${id}`)
    revalidatePath('/suppliers')
    return { ok: 'Saved.' }
  }
  const { data, error } = await supabase.from('suppliers').insert(v).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/suppliers')
  redirect(`/suppliers/${data.id}`)
}
