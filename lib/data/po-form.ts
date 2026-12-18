import type { SupabaseClient } from '@supabase/supabase-js'
import { activeOr } from './lookups'
import { productLabel } from '@/lib/sku'

// include: ids already on the PO being edited, kept in the lists even if deactivated since.
export async function poFormOptions(db: SupabaseClient, include: { supplier?: string; products?: (string | null)[]; mixes?: (string | null)[] } = {}) {
  const tag = (name: string, active: boolean) => (active ? name : `${name} (inactive)`)
  const [{ data: suppliers }, { data: products }, { data: stock }, { data: mixes }] = await Promise.all([
    db.from('suppliers').select('id, name, active').or(activeOr([include.supplier])).order('name'),
    db.from('products').select('id, name, pack_size, cost_price, type, active').or(activeOr(include.products ?? [])).order('name'),
    db.from('v_stock').select('product_id, available'),
    db.from('custom_mixes').select('id, name, active').or(activeOr(include.mixes ?? [])).order('name'),
  ])
  const avail = new Map((stock ?? []).map((s) => [s.product_id, Number(s.available)]))
  return {
    suppliers: (suppliers ?? []).map((s) => ({ id: s.id, name: tag(s.name, s.active) })),
    products: (products ?? []).map((p) => ({ id: p.id, name: tag(productLabel(p), p.active), cost_price: Number(p.cost_price), available: avail.has(p.id) ? avail.get(p.id)! : null })),
    mixes: (mixes ?? []).map((m) => ({ id: m.id, name: tag(m.name, m.active) })),
  }
}
