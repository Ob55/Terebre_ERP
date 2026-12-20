'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

const refresh = (id?: string) => { if (id) revalidatePath(`/expenses/${id}`); revalidatePath('/expenses') }

export async function createExpense(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const amount = Number(f.get('amount'))
  const description = String(f.get('description') ?? '').trim()
  const category_id = String(f.get('category_id') ?? '').trim() || null
  const expense_date = String(f.get('expense_date') ?? '').trim() || null
  const receipt_url = String(f.get('receipt_url') ?? '').trim() || null
  if (!(amount > 0)) return { error: 'Enter an amount above zero.' }
  if (!description) return { error: 'Enter a description.' }
  const supabase = await createClient()
  const { data, error } = await supabase.from('expenses').insert({
    staff_id: me.id, amount, description, category_id, expense_date, receipt_url,
  }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/expenses')
  redirect(`/expenses/${data.id}`)
}

export async function submitExpense(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('expense_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('expenses').update({ status: 'submitted', submitted_at: new Date().toISOString() }).eq('id', id).eq('status', 'draft')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Expense submitted for approval.' }
}

export async function approveExpense(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('expense_id'))
  const supabase = await createClient()
  const { data: exp } = await supabase.from('expenses').select('staff_id').eq('id', id).single()
  if (exp?.staff_id === me.id) return { error: 'You cannot approve your own expense.' }
  const { error } = await supabase.from('expenses').update({
    status: 'approved', approved_by: me.id, approved_at: new Date().toISOString(),
  }).eq('id', id).eq('status', 'submitted')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Expense approved.' }
}

export async function rejectExpense(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('expense_id'))
  const reason = String(f.get('reason') ?? '').trim()
  if (!reason) return { error: 'Give a reason for the rejection.' }
  const supabase = await createClient()
  const { error } = await supabase.from('expenses').update({
    status: 'rejected', approved_by: me.id, rejection_reason: reason,
  }).eq('id', id).eq('status', 'submitted')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Expense rejected.' }
}

export async function markExpensePaid(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('expense_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('expenses').update({
    status: 'paid', paid_at: new Date().toISOString(),
  }).eq('id', id).eq('status', 'approved')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Expense marked as paid.' }
}
