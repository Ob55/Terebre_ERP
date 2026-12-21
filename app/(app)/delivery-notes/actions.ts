'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import { sendDeliveryNote } from '@/lib/send-delivery-note'
import { describeSend } from '@/lib/send-invoice'
import type { ActionState } from '@/lib/types'

export async function resendDeliveryNote(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const r = await sendDeliveryNote(await createClient(), id)
  revalidatePath(`/delivery-notes/${id}`)
  revalidatePath('/delivery-notes')
  if (r.error) return { error: r.error }
  const failed = r.results.filter((x) => x.status === 'failed')
  return failed.length ? { error: describeSend(r.results) } : { ok: describeSend(r.results) }
}

export async function createDeliveryNote(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const so_id = String(f.get('so_id') ?? '')
  if (!so_id) return { error: 'No sales order specified.' }

  let linesInput: { so_line_id: string; delivered: number }[]
  try { linesInput = JSON.parse(String(f.get('lines') ?? '[]')) } catch { return { error: 'Lines could not be read.' } }
  if (!linesInput.length) return { error: 'Add at least one delivery line.' }

  const payload = {
    so_id,
    delivery_address: String(f.get('delivery_address') ?? '').trim() || null,
    delivered_by: String(f.get('delivered_by') ?? '').trim() || null,
    notes: String(f.get('notes') ?? '').trim() || null,
    lines: linesInput,
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('create_delivery_note', { p: payload })
  if (error) return { error: friendly(error) }

  revalidatePath('/delivery-notes')
  revalidatePath('/sales-orders')
  revalidatePath(`/sales-orders/${so_id}`)
  revalidatePath('/inventory')
  return { ok: 'Delivery note created. Stock has been reduced.' }
}

export async function markReceived(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const receivedBy = String(f.get('received_by_name') ?? '').trim()
  const supabase = await createClient()
  const { error } = await supabase.from('delivery_notes')
    .update({ status: 'delivered', received_at: new Date().toISOString(), received_by_name: receivedBy || null })
    .eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/delivery-notes/${id}`)
  revalidatePath('/delivery-notes')
  return { ok: 'Marked as received.' }
}

function generateDeliveryCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}

export async function assignRider(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const rider_id = String(f.get('rider_id') ?? '').trim()
  const zone_id = String(f.get('zone_id') ?? '').trim() || null
  const delivery_option = String(f.get('delivery_option') ?? 'door').trim()
  if (!rider_id) return { error: 'Select a rider or courier.' }
  const supabase = await createClient()
  const { error } = await supabase.from('delivery_notes').update({
    rider_id, zone_id, delivery_option,
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/delivery-notes/${id}`)
  return { ok: 'Rider assigned.' }
}

export async function markDispatched(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const code = generateDeliveryCode()
  const supabase = await createClient()
  const { error } = await supabase.from('delivery_notes').update({
    status: 'dispatched',
    dispatched_at: new Date().toISOString(),
    delivery_code: code,
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/delivery-notes/${id}`)
  revalidatePath('/delivery-notes')
  return { ok: `Dispatched. Delivery code: ${code}` }
}

export async function markOutForDelivery(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('delivery_notes').update({
    status: 'out_for_delivery',
    out_for_delivery_at: new Date().toISOString(),
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/delivery-notes/${id}`)
  revalidatePath('/delivery-notes')
  return { ok: 'Marked out for delivery.' }
}

export async function markDelivered(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const code = String(f.get('delivery_code_input') ?? '').trim()
  const receivedBy = String(f.get('received_by_name') ?? '').trim()
  const supabase = await createClient()

  const { data: dn } = await supabase.from('delivery_notes').select('delivery_code').eq('id', id).single()
  if (dn?.delivery_code && code !== dn.delivery_code) {
    return { error: 'Delivery code does not match. Ask the customer for the correct code.' }
  }

  const { error } = await supabase.from('delivery_notes').update({
    status: 'delivered',
    received_at: new Date().toISOString(),
    received_by_name: receivedBy || null,
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/delivery-notes/${id}`)
  revalidatePath('/delivery-notes')
  return { ok: 'Delivery confirmed.' }
}

export async function markFailed(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('dn_id'))
  const reason = String(f.get('failed_reason') ?? '').trim()
  if (!reason) return { error: 'Enter the reason for failed delivery.' }
  const supabase = await createClient()
  const { data: dn } = await supabase.from('delivery_notes').select('failed_count').eq('id', id).single()
  const count = Number(dn?.failed_count ?? 0) + 1
  const { error } = await supabase.from('delivery_notes').update({
    status: 'failed',
    failed_reason: reason,
    failed_count: count,
  }).eq('id', id)
  if (error) return { error: friendly(error) }
  revalidatePath(`/delivery-notes/${id}`)
  revalidatePath('/delivery-notes')
  return { ok: `Delivery marked as failed (attempt ${count}).` }
}
