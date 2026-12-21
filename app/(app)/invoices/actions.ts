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

export async function markAsPaid(_: MarkPaidResult, f: FormData): Promise<MarkPaidResult> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('invoice_id'))
  const supabase = await createClient()

  const { data: inv } = await supabase
    .from('invoices')
    .select('id, invoice_no, total, amount_paid, credited, status, customer_id')
    .eq('id', id)
    .single()
  if (!inv) return { error: 'Invoice not found.' }
  if (inv.status === 'void') return { error: 'Cannot pay a void invoice.' }
  if (inv.status === 'paid') return { error: 'This invoice is already paid.' }

  const balance = Number(inv.total) - Number(inv.amount_paid) - Number(inv.credited)
  if (balance <= 0) return { error: 'Nothing owed on this invoice.' }

  const ref = `MANUAL-${inv.invoice_no}`
  const { data: pay, error: payErr } = await supabase
    .from('payments')
    .insert({
      source: 'manual' as const,
      method: 'cash' as const,
      is_manual: true,
      manual_reason: 'Marked as paid by admin',
      reference: ref,
      amount: balance,
      customer_id: inv.customer_id,
      invoice_id: inv.id,
      match_status: 'matched' as const,
      matched_at: new Date().toISOString(),
      matched_by: me.id,
    })
    .select('id')
    .single()
  if (payErr) return { error: friendly(payErr) }

  const { error: allocErr } = await supabase.rpc('apply_payment', { p_payment: pay.id, p_invoice: inv.id })
  if (allocErr) return { error: friendly(allocErr) }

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
