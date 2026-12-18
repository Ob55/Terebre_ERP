'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

// Admin only (SOP): stock count corrections, damages, samples, opening stock.
export async function adjustStock(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const product_id = String(f.get('product_id') ?? '')
  const type = String(f.get('type') ?? 'adjustment')
  const direction = String(f.get('direction') ?? 'out')
  const qty = Number(f.get('qty'))
  const reason = String(f.get('reason') ?? '').trim()
  if (!product_id) return { error: 'Choose a product.' }
  if (!(qty > 0)) return { error: 'Enter a quantity above 0.' }
  if (!reason) return { error: 'Every adjustment needs a reason.' }
  if (!['adjustment', 'opening'].includes(type)) return { error: 'Unknown adjustment type.' }
  const signed = type === 'opening' || direction === 'in' ? qty : -qty
  const { error } = await (await createClient()).from('stock_movements').insert({
    product_id, qty: signed, type, reason, ref_table: 'manual', is_manual: true, manual_reason: reason,
  })
  if (error) return { error: friendly(error) }
  revalidatePath('/inventory')
  revalidatePath('/dashboard')
  return { ok: `Stock ${signed > 0 ? 'increased' : 'reduced'} by ${qty}.` }
}

// "Add stock" on a product row: the quantity goes on top of what is already there (a stock movement,
// so it shows in Movements and the audit log with who added it). Admin only, like every stock adjustment.
export async function addStock(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const product_id = String(f.get('product_id') ?? '')
  const qty = Number(String(f.get('qty') ?? '').replace(/,/g, ''))
  const note = String(f.get('note') ?? '').trim()
  if (!product_id) return { error: 'Choose a product.' }
  if (!(qty > 0)) return { error: 'Enter how many to add (more than 0).' }
  const supabase = await createClient()
  const { data: p } = await supabase.from('products').select('type').eq('id', product_id).single()
  if (p?.type !== 'stock') return { error: 'This product is made to order, so it has no stock.' }
  const reason = note ? `Stock added: ${note}` : 'Stock added'
  const { error } = await supabase.from('stock_movements').insert({ product_id, qty, type: 'adjustment', reason, ref_table: 'manual' })
  if (error) return { error: friendly(error) }
  revalidatePath('/inventory')
  revalidatePath('/dashboard')
  return { ok: `Added ${qty.toLocaleString()}.` }
}
