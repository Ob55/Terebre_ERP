'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function saveProduct(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }

  const id = String(f.get('id') ?? '') || null
  const num = (k: string) => Number(String(f.get(k) ?? '').replace(/,/g, ''))
  const productLine = String(f.get('product_line') ?? '').trim()
  const validLines = ['herbal_teas', 'extracts', 'ointments', 'cashew', 'flours', 'supplements', 'other']
  const row = {
    sku: String(f.get('sku') ?? '').trim().toUpperCase(),
    name: String(f.get('name') ?? '').trim(),
    line: String(f.get('line') ?? '').trim(),
    unit: String(f.get('unit') ?? 'pack').trim(),
    pack_size: String(f.get('pack_size') ?? '').trim() || null,
    type: f.get('type') === 'custom' ? 'custom' : 'stock',
    cost_price: num('cost_price'),
    sell_price: num('sell_price'),
    low_stock_level: num('low_stock_level') || 0,
    active: f.get('active') === 'on',
    product_line: validLines.includes(productLine) ? productLine : null,
    sell_online: f.get('sell_online') === 'on',
    cleared_for_sale: f.get('cleared_for_sale') === 'on',
    kebs_permit_ref: String(f.get('kebs_permit_ref') ?? '').trim() || null,
    min_order_qty: num('min_order_qty') || 1,
    member_discount_pct: num('member_discount_pct') || 0,
    image_url: String(f.get('image_url') ?? '').trim() || null,
    description: String(f.get('description') ?? '').trim() || null,
  }
  if (!row.sku || !row.name || !row.line) return { error: 'SKU, name and product line are required.' }
  if ([row.cost_price, row.sell_price, row.low_stock_level].some((n) => Number.isNaN(n) || n < 0)) {
    return { error: 'Prices and the low-stock level must be zero or more.' }
  }

  if (row.cleared_for_sale && !row.kebs_permit_ref) return { error: 'Enter the KEBS permit number before clearing this product for sale.' }

  const supabase = await createClient()
  const q = id
    ? supabase.from('products').update(row).eq('id', id).select('id').single()
    : supabase.from('products').insert(row).select('id').single()
  const { data, error } = await q
  if (error) return { error: friendly(error) }

  revalidatePath('/products')
  if (!id) redirect(`/products/${data.id}`)
  revalidatePath(`/products/${id}`)
  return { ok: 'Saved. Price changes are kept in the history below.' }
}
