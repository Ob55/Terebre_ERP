'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

const refresh = (id?: string) => { if (id) revalidatePath(`/advances/${id}`); revalidatePath('/advances') }

export async function requestAdvance(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const amount = Number(f.get('amount'))
  const purpose = String(f.get('purpose') ?? '').trim()
  const deadline = String(f.get('accounting_deadline') ?? '').trim() || null
  if (!(amount > 0)) return { error: 'Enter an amount above zero.' }
  if (!purpose) return { error: 'Enter the purpose of the advance.' }
  const supabase = await createClient()
  const { data, error } = await supabase.from('advances').insert({
    staff_id: me.id, amount, purpose, accounting_deadline: deadline,
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/advances')
  redirect(`/advances/${data.id}`)
}

export async function approveAdvance(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('advance_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('advances').update({
    status: 'approved', approved_by: me.id, approved_at: new Date().toISOString(),
  }).eq('id', id).eq('status', 'requested')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Advance approved.' }
}

export async function disburseAdvance(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('advance_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('advances').update({
    status: 'disbursed', disbursed_at: new Date().toISOString(), balance: Number(f.get('amount') ?? 0),
  }).eq('id', id).eq('status', 'approved')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Advance disbursed.' }
}

export async function markAccounted(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('advance_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('advances').update({
    status: 'accounted', accounted_at: new Date().toISOString(), balance: 0,
  }).eq('id', id).eq('status', 'disbursed')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Advance accounted for.' }
}
