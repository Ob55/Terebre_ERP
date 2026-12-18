'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { money } from '@/lib/format'
import { emailSupplier, submitSupplierInvoice } from '@/lib/supplier-invoice'
import { portalUrl } from '@/lib/notify/supplier'
import type { ActionState } from '@/lib/types'

function refresh(id: string) {
  revalidatePath(`/supplier-invoices/${id}`)
  revalidatePath('/supplier-invoices')
  revalidatePath('/dashboard')
}

export async function enterSupplierInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const r = await submitSupplierInvoice(await createClient(), f, { asAdmin: true })
  if ('error' in r) return { error: r.error }
  revalidatePath('/supplier-invoices')
  redirect(`/supplier-invoices/${r.id}`)
}

export async function setSupplierInvoiceStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const status = String(f.get('status'))
  const reason = String(f.get('reason') ?? '').trim() || null
  const supabase = await createClient()
  const { data: si, error } = await supabase.rpc('set_supplier_invoice_status', { p_id: id, p_status: status, p_reason: reason })
  if (error) return { error: friendly(error) }
  await emailSupplier(supabase, si.supplier_id, {
    subject: `Invoice ${si.supplier_ref ?? si.inv_no} ${status === 'approved' ? 'approved' : 'disputed'} by Terebra`,
    body: status === 'approved'
      ? `Your invoice ${si.supplier_ref ?? ''} (${si.inv_no}, ${money(si.total)}) has been approved for payment, due ${si.due_date}.`
      : `Your invoice ${si.supplier_ref ?? ''} (${si.inv_no}) is disputed: ${reason}\n\nPlease contact Terebra or submit a corrected invoice: ${portalUrl('/supplier')}`,
    template: `supplier_invoice_${status}`, related: { table: 'supplier_invoices', id },
  })
  refresh(id)
  return { ok: status === 'approved' ? 'Approved. The supplier has been told.' : 'Disputed. The supplier has been told why.' }
}

export async function recordSupplierPayment(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const amount = Number(String(f.get('amount') ?? '').replace(/,/g, ''))
  if (!(amount > 0)) return { error: 'Enter the amount paid.' }
  const method = String(f.get('method') ?? 'bank')
  const reference = String(f.get('reference') ?? '').trim()
  if (!reference) return { error: 'Enter the payment reference (bank ref or M-Pesa code).' }
  const m = readManual(f)
  const supabase = await createClient()
  const { data: pay, error } = await supabase.from('supplier_payments').insert({
    supplier_invoice_id: id, amount, method, reference, paid_at: String(f.get('paid_at') || '') || undefined,
    is_manual: m.is_manual, manual_reason: m.manual_reason, ...(m.txn_date && { txn_date: m.txn_date }),
  }).select('supplier_id').single()
  if (error) return { error: friendly(error) }
  // Read after the insert: the balance is updated by a trigger at the end of that statement.
  const { data: si } = await supabase.from('supplier_invoices').select('inv_no, supplier_ref, total, amount_paid').eq('id', id).single()
  if (!si) return { error: 'Payment saved, but the invoice could not be re-read.' }
  await emailSupplier(supabase, pay.supplier_id, {
    subject: `Payment of ${money(amount)} from Terebra`,
    body: `Terebra has paid ${money(amount)} by ${method} (ref ${reference}) for invoice ${si.supplier_ref ?? si.inv_no}. Balance on this invoice: ${money(Number(si.total) - Number(si.amount_paid))}.`,
    template: 'supplier_payment', related: { table: 'supplier_invoices', id },
  })
  refresh(id)
  return { ok: 'Payment recorded and the supplier has been sent a payment advice.' }
}

export async function voidSupplierInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const { error } = await (await createClient()).rpc('void_supplier_invoice', { p_id: id, p_reason: String(f.get('reason') ?? '') })
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Supplier invoice voided. It no longer counts as owed, and the PO quantities can be invoiced again.' }
}
