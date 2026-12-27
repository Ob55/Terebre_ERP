'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { sendInvoice, describeSend } from '@/lib/send-invoice'
import type { ActionState } from '@/lib/types'

const refresh = (id: string) => { revalidatePath(`/invoices/${id}`); revalidatePath('/invoices') }

export async function resendInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('invoice_id'))
  const r = await sendInvoice(await createClient(), id)
  refresh(id)
  if (r.error) return { error: r.error }
  const failed = r.results.filter((x) => x.status === 'failed')
  return failed.length ? { error: describeSend(r.results) } : { ok: describeSend(r.results) }
}

export async function voidInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('invoice_id'))
  const reason = String(f.get('reason') ?? '').trim()
  if (!reason) return { error: 'Give a reason for the void.' }
  const { error } = await (await createClient()).rpc('void_invoice', { p_invoice: id, p_reason: reason })
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Invoice voided. Stock reservations released; the number stays used.' }
}

export async function issueCreditNote(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('invoice_id'))
  const amount = Number(f.get('amount'))
  const reason = String(f.get('reason') ?? '').trim()
  if (!(amount > 0)) return { error: 'Enter an amount above zero.' }
  if (!reason) return { error: 'Give a reason for the credit note.' }
  const m = readManual(f)
  const { data, error } = await (await createClient()).rpc('create_credit_note', {
    p_invoice: id, p_amount: amount, p_reason: reason,
    p_is_manual: m.is_manual, p_manual_reason: m.manual_reason, p_txn_date: m.txn_date ?? null,
  })
  if (error) return { error: friendly(error) }
  refresh(id)
  revalidatePath('/credit-notes')
  return { ok: `Credit note ${data.cn_no} issued.` }
}

export type MarkPaidResult = ActionState & { receiptId?: string; receiptNo?: string }

const PAID_BY = ['mpesa', 'bank', 'cheque', 'cash', 'other']

// Settles the whole balance in one step. The admin says how the money came in and confirms it.
export async function markAsPaid(_: MarkPaidResult, f: FormData): Promise<MarkPaidResult> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('invoice_id'))
  const method = String(f.get('method') ?? '')
  if (!PAID_BY.includes(method)) return { error: 'Choose how it was paid.' }
  const typed = String(f.get('reference') ?? '').trim()
  const code = typed.replace(/\s/g, '').toUpperCase()
  if (method === 'mpesa' && !/^[A-Z0-9]{10}$/.test(code)) return { error: 'Enter the 10-character M-Pesa transaction code, e.g. QK12ABC3DE.' }
  if (method !== 'mpesa' && method !== 'cash' && !typed) return { error: 'Enter the reference (slip, cheque or receipt number).' }
  if (f.get('confirm') !== 'yes') return { error: 'Tick the box to confirm the money was received.' }
  const supabase = await createClient()

  const { data: inv } = await supabase
    .from('invoices')
    .select('id, invoice_no, total, amount_paid, credited, status, customer_id')
    .eq('id', id)
    .single()
  if (!inv) return { error: 'Invoice not found.' }
  if (inv.status === 'void') return { error: 'Cannot pay a void invoice.' }
  if (inv.status === 'paid') return { error: 'This invoice is already paid.' }

  const balance = Number((Number(inv.total) - Number(inv.amount_paid) - Number(inv.credited)).toFixed(2))
  if (balance <= 0) return { error: 'Nothing owed on this invoice.' }
  if (Number(Number(f.get('balance')).toFixed(2)) !== balance) return { error: 'The balance has changed since you opened this page. Refresh and check it again.' }

  // Safaricom may already have reported this code: use that payment instead of recording it twice.
  const { data: arrived } = method === 'mpesa'
    ? await supabase.from('payments').select('id, amount').eq('mpesa_trans_id', code).eq('match_status', 'unmatched').maybeSingle()
    : { data: null }
  if (arrived && Number(arrived.amount) < balance) {
    return { error: `Only KES ${Number(arrived.amount).toLocaleString('en-KE')} arrived with code ${code}. Match it to this invoice under Payments.` }
  }

  const { data: pay, error: payErr } = arrived ? { data: arrived, error: null } : await supabase
    .from('payments')
    .insert({
      source: 'manual' as const,
      method,
      mpesa_trans_id: method === 'mpesa' ? code : null,
      is_manual: true,
      manual_reason: 'Marked as paid by admin',
      reference: method === 'mpesa' ? null : typed || `MANUAL-${inv.invoice_no}`,
      amount: balance,
      customer_id: inv.customer_id,
      invoice_id: inv.id,
    })
    .select('id')
    .single()
  if (payErr) return { error: friendly(payErr) }

  const { error: allocErr } = await supabase.rpc('apply_payment', { p_payment: pay.id, p_invoice: inv.id })
  // The payment row already exists: leave it in the unmatched queue rather than have it recorded twice.
  if (allocErr) {
    revalidatePath('/payments')
    return { error: `The payment is saved but not applied: ${friendly(allocErr)} Match it under Payments; do not record it again.` }
  }

  const { data: rcpt, error: rcptErr } = await supabase.rpc('create_receipt', { p_payment: pay.id })
  if (rcptErr) return { error: friendly(rcptErr) }

  refresh(id)
  revalidatePath('/receipts')
  revalidatePath('/payments')
  const receiptId = rcpt?.receipt_id as string | undefined
  const receiptNo = rcpt?.receipt_no as string | undefined
  return { ok: `Marked as paid. Receipt ${receiptNo ?? ''} created.`, receiptId, receiptNo }
}

export async function overrideStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('invoice_id'))
  const status = String(f.get('status') ?? '')
  const reason = String(f.get('reason') ?? '').trim()
  const supabase = await createClient()
  const { error } = status === 'clear'
    ? await supabase.rpc('override_invoice_status', { p_invoice: id, p_status: null, p_reason: null })
    : await supabase.rpc('override_invoice_status', { p_invoice: id, p_status: status, p_reason: reason })
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: status === 'clear' ? 'Override cleared; status follows payments again.' : 'Status overridden.' }
}
