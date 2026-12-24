'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { sendReceipt } from '@/lib/payments'
import type { ActionState } from '@/lib/types'

const METHODS = ['mpesa', 'bank', 'cheque', 'cash', 'other']

function refreshAll(id?: string) {
  revalidatePath('/payments')
  revalidatePath('/invoices')
  revalidatePath('/dashboard')
  if (id) revalidatePath(`/payments/${id}`)
}

export async function recordPayment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  const method = String(f.get('method') ?? 'mpesa')
  if (!METHODS.includes(method)) return { error: 'Choose how it was paid.' }
  if (method === 'cash' && me.role !== 'admin') return { error: 'Cash payments need Admin approval (SOP 3).' }
  const amount = Number(String(f.get('amount') ?? '').replace(/,/g, ''))
  if (!(amount > 0)) return { error: 'Enter the amount received.' }
  const receivedOn = String(f.get('received_on') ?? '')
  const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn) || receivedOn > todayIso) return { error: 'Enter the date the money was received (not in the future).' }

  const invoiceId = String(f.get('invoice_id') ?? '') || null
  const supabase = await createClient()
  let billRef = String(f.get('bill_ref') ?? '').trim() || null
  if (invoiceId) {
    const { data: inv } = await supabase.from('invoices').select('invoice_no').eq('id', invoiceId).single()
    billRef = inv?.invoice_no ?? billRef
  }

  const m = readManual(f)
  const { data: pay, error } = await supabase.from('payments').insert({
    source: 'manual', method,
    mpesa_trans_id: method === 'mpesa' ? String(f.get('mpesa_code') ?? '') : null,
    reference: method === 'mpesa' ? null : String(f.get('reference') ?? '').trim() || (method === 'cash' ? `CASH-${billRef ?? receivedOn}` : null),
    amount, bill_ref: billRef,
    payer_name: String(f.get('payer_name') ?? '').trim() || null,
    msisdn: String(f.get('msisdn') ?? '').trim() || null,
    received_at: `${receivedOn}T12:00:00+03:00`,
    is_manual: m.is_manual, manual_reason: m.manual_reason, ...(m.txn_date && { txn_date: m.txn_date }),
  }).select('id').single()
  if (error) return { error: friendly(error) }

  const { data: status, error: mErr } = invoiceId
    ? await supabase.rpc('apply_payment', { p_payment: pay.id, p_invoice: invoiceId }).then((r) => ({ data: r.error ? null : 'matched', error: r.error }))
    : await supabase.rpc('match_payment', { p_payment: pay.id })
  // The payment row already exists: never return to the form (a resubmit would record it twice).
  if (mErr) { refreshAll(); redirect(`/payments/${pay.id}?recorded=unmatched`) }
  if (status !== 'unmatched') await sendReceipt(supabase, pay.id)

  refreshAll()
  redirect(`/payments/${pay.id}?recorded=${status}`)
}

export async function matchPayment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('payment_id'))
  const target = String(f.get('target') ?? '')
  const supabase = await createClient()
  const [kind, targetId] = target.split(':')
  if (!targetId) return { error: 'Choose an invoice or a customer.' }
  const { error } = kind === 'inv'
    ? await supabase.rpc('apply_payment', { p_payment: id, p_invoice: targetId })
    : await supabase.rpc('apply_payment', { p_payment: id, p_invoice: null, p_customer: targetId })
  if (error) return { error: friendly(error) }
  await sendReceipt(supabase, id)
  refreshAll(id)
  return { ok: kind === 'inv' ? 'Matched. The customer has been sent a receipt.' : 'Held as customer credit; it will apply to their next invoice.' }
}

export async function unmatchPayment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('payment_id'))
  const { error } = await (await createClient()).rpc('unmatch_payment', { p_payment: id, p_reason: String(f.get('reason') ?? '') })
  if (error) return { error: friendly(error) }
  refreshAll(id)
  return { ok: 'Unmatched. It is back in the queue.' }
}

export async function voidPayment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const { error } = await (await createClient()).rpc('void_payment', { p_payment: id, p_reason: String(f.get('reason') ?? '') })
  if (error) return { error: friendly(error) }
  refreshAll(id)
  return { ok: 'Payment voided. It no longer counts anywhere, and its M-Pesa code can be recorded again.' }
}
