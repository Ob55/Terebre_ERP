'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function createSubscription(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const customer_id = String(f.get('customer_id') ?? '').trim()
  const product_id = String(f.get('product_id') ?? '').trim()
  if (!customer_id) return { error: 'Choose a customer.' }
  if (!product_id) return { error: 'Choose a product.' }
  const qty = Number(f.get('qty') || 1)
  const interval_days = Number(f.get('interval_days') || 30)
  const next_due = String(f.get('next_due') || new Date(Date.now() + interval_days * 86400000).toISOString().slice(0, 10))
  const supabase = await createClient()
  const { error } = await supabase.from('subscriptions').insert({
    customer_id, product_id, qty, interval_days, next_due,
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/subscriptions')
  return { ok: 'Subscription created.' }
}

export async function pauseSubscription(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('subscriptions').update({ status: 'paused', paused_at: new Date().toISOString() }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/subscriptions')
  revalidatePath(`/subscriptions/${id}`)
  return { ok: 'Subscription paused.' }
}

export async function resumeSubscription(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('subscriptions').update({ status: 'active', paused_at: null }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/subscriptions')
  revalidatePath(`/subscriptions/${id}`)
  return { ok: 'Subscription resumed.' }
}

export async function cancelSubscription(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('subscriptions').update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath('/subscriptions')
  revalidatePath(`/subscriptions/${id}`)
  return { ok: 'Subscription cancelled.' }
}
