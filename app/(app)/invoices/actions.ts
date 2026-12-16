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

export async function sendStkPrompt(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const { mpesaConfigured, stkPush } = await import('@/lib/mpesa/daraja')
  const { normalizePhone, isKenyanMobile } = await import('@/lib/phone')
  if (!mpesaConfigured()) return { error: 'M-Pesa is not set up yet (Daraja keys missing in the environment).' }

  const id = String(f.get('invoice_id'))
  const phone = normalizePhone(String(f.get('phone') ?? ''))
  if (!isKenyanMobile(phone)) return { error: 'Enter the Safaricom number to prompt, e.g. 0712 345 678.' }
  const supabase = await createClient()
  const { data: inv } = await supabase.from('v_invoice_balance').select('invoice_no, balance, status').eq('id', id).single()
  if (!inv || inv.status === 'void') return { error: 'Invoice not found or void.' }
  const amount = Math.ceil(Number(inv.balance))
  if (amount < 1) return { error: 'Nothing is owed on this invoice.' }

  try {
    const r = await stkPush(phone, amount, inv.invoice_no)
    await supabase.from('stk_requests').insert({
      invoice_id: id, phone, amount, merchant_request_id: r.MerchantRequestID, checkout_request_id: r.CheckoutRequestID,
    })
    refresh(id)
    return { ok: `Prompt sent to ${phone.replace(/^254/, '0')} for KES ${amount.toLocaleString()}. The invoice updates when they enter their PIN.` }
  } catch (e) {
    return { error: `M-Pesa did not accept the prompt: ${e instanceof Error ? e.message : String(e)}` }
  }
}
