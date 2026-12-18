'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { sendInvoice, describeSend } from '@/lib/send-invoice'
import type { ActionState } from '@/lib/types'
import { productLabels } from '@/lib/sku'

type LineIn = {
  kind: 'product' | 'mix' | 'new_mix'; product_id?: string; custom_mix_id?: string
  new_mix?: { name: string; recipe_text: string }; qty: string; unit_price: string; discount: string
}

export async function createSalesOrder(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  let lines: LineIn[]
  try { lines = JSON.parse(String(f.get('lines') ?? '[]')) } catch { return { error: 'The order lines could not be read.' } }
  const customer_id = String(f.get('customer_id') ?? '')
  if (!customer_id) return { error: 'Choose a customer.' }
  if (!lines.length) return { error: 'Add at least one line.' }

  const m = readManual(f)
  const supabase = await createClient()
  const labels = await productLabels(supabase, lines.map((l) => (l.kind === 'product' ? l.product_id : null)))
  const payload = {
    customer_id,
    notes: String(f.get('notes') ?? '').trim() || null,
    order_discount: Number(f.get('order_discount') || 0),
    ...m,
    lines: lines.map((l) => ({
      ...(l.kind === 'product' && { product_id: l.product_id, description: labels.get(l.product_id ?? '') ?? '' }),
      ...(l.kind === 'mix' && { custom_mix_id: l.custom_mix_id }),
      ...(l.kind === 'new_mix' && { new_mix: l.new_mix }),
      qty: Number(l.qty),
      unit_price: l.unit_price === '' ? null : Number(l.unit_price),
      discount: Number(l.discount || 0),
    })),
  }

  const { data, error } = await supabase.rpc('create_sales_order', { p: payload })
  if (error) return { error: friendly(error) }

  let sent = ''
  if (f.get('send_now') === 'on') {
    const r = await sendInvoice(supabase, data.invoice_id)
    sent = r.error ?? describeSend(r.results)
  }
  revalidatePath('/sales-orders')
  revalidatePath('/invoices')
  redirect(`/invoices/${data.invoice_id}?new=1${sent ? `&sent=${encodeURIComponent(sent)}` : ''}`)
}

export async function deliverOrder(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('so_id'))
  const supabase = await createClient()
  const { error } = await supabase.rpc('deliver_so', { p_so: id })
  if (error) return { error: friendly(error) }
  revalidatePath(`/sales-orders/${id}`)
  revalidatePath('/sales-orders')
  return { ok: 'Marked delivered. Stock has been reduced.' }
}

export async function cancelOrder(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const { error } = await (await createClient()).rpc('cancel_sales_order', { p_so: id, p_reason: String(f.get('reason') ?? '') })
  if (error) return { error: friendly(error) }
  revalidatePath(`/sales-orders/${id}`); revalidatePath('/sales-orders'); revalidatePath('/invoices'); revalidatePath('/inventory')
  return { ok: 'Order cancelled. The invoice is void and the reserved stock is free again.' }
}
