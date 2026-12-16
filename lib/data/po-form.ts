import type { SupabaseClient } from '@supabase/supabase-js'

export async function poFormOptions(db: SupabaseClient) {
  const [{ data: suppliers }, { data: products }, { data: stock }, { data: mixes }] = await Promise.all([
    db.from('suppliers').select('id, name').eq('active', true).order('name'),
    db.from('products').select('id, name, cost_price, type').eq('active', true).order('name'),
    db.from('v_stock').select('product_id, available'),
    db.from('custom_mixes').select('id, name').eq('active', true).order('name'),
  ])
  const avail = new Map((stock ?? []).map((s) => [s.product_id, Number(s.available)]))
  return {
    suppliers: suppliers ?? [],
    products: (products ?? []).map((p) => ({ id: p.id, name: p.name, cost_price: Number(p.cost_price), available: avail.has(p.id) ? avail.get(p.id)! : null })),
    mixes: mixes ?? [],
  }
}
