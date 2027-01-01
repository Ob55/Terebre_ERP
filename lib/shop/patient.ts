import type { SupabaseClient } from '@supabase/supabase-js'
import { TEST_SKU } from '@/lib/shop/catalogue'

// Patients may not read the products table (it holds cost prices), so the server picks the safe columns.
// Pass the admin client, after checking who is asking.
export type ShopProduct = { id: string; name: string; line: string; pack: string; price: number; available: number; image_url: string | null; description: string | null }

export async function shopProducts(db: SupabaseClient): Promise<ShopProduct[]> {
  const [{ data, error }, { data: stock, error: sErr }] = await Promise.all([
    db.from('products').select('id, name, line, unit, pack_size, sell_price, image_url, description').eq('active', true).eq('type', 'stock')
      .gt('sell_price', 0).neq('sku', TEST_SKU).order('line').order('name').order('sell_price'),
    db.from('v_stock').select('product_id, available').eq('active', true),
  ])
  if (error || sErr) throw new Error('Could not load the products.')
  const left = new Map(stock.map((s) => [s.product_id, Number(s.available)]))
  const first = (line: string) => (line === 'Herbal teas' ? 0 : 1)
  return data.sort((a, b) => first(a.line) - first(b.line)).map((p) => ({ id: p.id, name: p.name, line: p.line, pack: p.pack_size || p.unit, price: Number(p.sell_price), available: Math.max(0, Math.floor(left.get(p.id) ?? 0)), image_url: p.image_url ?? null, description: p.description ?? null }))
}

/** What the patient types as the Paybill account number: their name. M-Pesa takes at most 20 characters. */
export function accountName(fullName: string) {
  const name = fullName.trim().replace(/\s+/g, ' ')
  if (name.length <= 20) return name
  const parts = name.split(' ')
  return `${parts[0]} ${parts[parts.length - 1]}`.slice(0, 20).trim()
}
