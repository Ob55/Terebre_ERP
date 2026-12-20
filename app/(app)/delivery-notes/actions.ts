'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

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
