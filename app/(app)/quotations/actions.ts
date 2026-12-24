'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { productLabels } from '@/lib/sku'
import { sendQuotation } from '@/lib/send-quotation'
import { describeSend } from '@/lib/send-invoice'
import type { ActionState } from '@/lib/types'

export async function resendQuotation(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('quote_id'))
  const r = await sendQuotation(await createClient(), id)
  revalidatePath(`/quotations/${id}`)
  revalidatePath('/quotations')
  if (r.error) return { error: r.error }
  const failed = r.results.filter((x) => x.status === 'failed')
  return failed.length ? { error: describeSend(r.results) } : { ok: describeSend(r.results) }
}

type LineIn = {
  kind: 'product' | 'mix' | 'new_mix'; product_id?: string; custom_mix_id?: string
  new_mix?: { name: string; recipe_text: string }; qty: string; unit_price: string; discount: string; unit: string
}

export async function createQuotation(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }

  let lines: LineIn[]
  try { lines = JSON.parse(String(f.get('lines') ?? '[]')) } catch { return { error: 'The quote lines could not be read.' } }
  const customer_id = String(f.get('customer_id') ?? '')
  if (!customer_id) return { error: 'Choose a customer.' }
  if (!lines.length) return { error: 'Add at least one line.' }

  const m = readManual(f)
  const supabase = await createClient()
  const labels = await productLabels(supabase, lines.map((l) => (l.kind === 'product' ? l.product_id : null)))
  const { data: settings } = await supabase.from('settings').select('quote_validity_days').eq('id', 1).single()
  const validDays = settings?.quote_validity_days ?? 14

  const quoteDate = String(f.get('quote_date') || new Date().toISOString().slice(0, 10))
  const validUntil = String(f.get('valid_until') || '')
  const computedValid = validUntil || new Date(Date.now() + validDays * 86400000).toISOString().slice(0, 10)

  const { data: qt, error } = await supabase.from('quotations').insert({
    customer_id,
    prepared_by: me.id,
    quote_date: quoteDate,
    valid_until: computedValid,
    subtotal: 0, discount: Number(f.get('order_discount') || 0),
    delivery_fee: Number(f.get('delivery_fee') || 0), total: 0,
    notes: String(f.get('notes') ?? '').trim() || null,
    status: 'draft',
    ...m,
  }).select('id').single()

  if (error || !qt) return { error: friendly(error!) }

  const lineRows = lines.map((l, i) => ({
    quote_id: qt.id,
    line_no: i + 1,
    ...(l.kind === 'product' && { product_id: l.product_id, description: labels.get(l.product_id ?? '') ?? '' }),
    ...(l.kind === 'mix' && { custom_mix_id: l.custom_mix_id }),
    ...(l.kind === 'new_mix' && { description: l.new_mix?.name ?? 'Custom mix' }),
    unit: l.unit || 'kg',
    qty: Number(l.qty),
    unit_price: Number(l.unit_price || 0),
    discount: Number(l.discount || 0),
  }))
  const { error: lineErr } = await supabase.from('quote_lines').insert(lineRows)
  if (lineErr) return { error: friendly(lineErr) }

  revalidatePath('/quotations')
  redirect(`/quotations/${qt.id}`)
}

export async function updateQuoteStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('id'))
  const status = String(f.get('status'))
  const supabase = await createClient()

  if (status === 'accepted') {
    const { error } = await supabase.from('quotations').update({ status: 'accepted', accepted_at: new Date().toISOString() }).eq('id', id)
    if (error) return { error: friendly(error) }
  } else if (status === 'cancelled') {
    const { error } = await supabase.from('quotations').update({ status: 'cancelled' }).eq('id', id)
    if (error) return { error: friendly(error) }
  } else if (status === 'sent') {
    const { error } = await supabase.from('quotations').update({ status: 'sent' }).eq('id', id)
    if (error) return { error: friendly(error) }
  } else {
    return { error: 'Invalid status.' }
  }

  revalidatePath(`/quotations/${id}`)
  revalidatePath('/quotations')
  return { ok: `Quote ${status}.` }
}

export async function convertToOrder(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const quoteId = String(f.get('quote_id'))
  const supabase = await createClient()

  const [{ data: qt }, { data: lines }] = await Promise.all([
    supabase.from('quotations').select('*').eq('id', quoteId).single(),
    supabase.from('quote_lines').select('*').eq('quote_id', quoteId).order('line_no'),
  ])
  if (!qt) return { error: 'Quote not found.' }
  if (qt.status !== 'accepted') return { error: 'Only accepted quotes can be converted.' }

  const payload = {
    customer_id: qt.customer_id,
    notes: qt.notes,
    order_discount: Number(qt.discount),
    lines: (lines ?? []).map((l) => ({
      ...(l.product_id && { product_id: l.product_id }),
      ...(l.custom_mix_id && { custom_mix_id: l.custom_mix_id }),
      description: l.description,
      qty: Number(l.qty),
      unit_price: Number(l.unit_price),
      discount: Number(l.discount),
    })),
  }

  const { data, error } = await supabase.rpc('create_sales_order', { p: payload })
  if (error) return { error: friendly(error) }

  await supabase.from('quotations').update({ so_id: data.so_id }).eq('id', quoteId)

  revalidatePath('/quotations')
  revalidatePath('/sales-orders')
  revalidatePath('/invoices')
  redirect(`/sales-orders/${data.so_id}?from_quote=${qt.quote_no}`)
}
