// Terebra SKU format (price list, Dec 2026): brand-category-product-size-pack, e.g.
//   TRB-HT-001-060G-P01  Joint Comfort Herbal Tonic Tea, 1 x 60 g
//   TRB-HT-001-060G-P04  the same tea, 4 x 60 g
//   TRB-EO-001-060ML-P01 Eczema Extract Oil, 1 bottle
import type { SupabaseClient } from '@supabase/supabase-js'

export const BRAND = 'TRB'

export type Category = { code: string; line: string; unit: 'pack' | 'bottle'; sizeUnit: 'g' | 'ml' }
export const CATEGORIES: Category[] = [
  { code: 'HT', line: 'Herbal Tonic Tea', unit: 'pack', sizeUnit: 'g' },
  { code: 'EO', line: 'Extract Oil', unit: 'bottle', sizeUnit: 'ml' },
]

const pad = (n: number, w: number) => String(Math.max(0, Math.trunc(n))).padStart(w, '0')

export function buildSku(o: { category: string; number: number; size: number; sizeUnit: string; packs: number }) {
  return `${BRAND}-${o.category.toUpperCase()}-${pad(o.number, 3)}-${pad(o.size, 3)}${o.sizeUnit.toUpperCase()}-P${pad(o.packs, 2)}`
}

// "1 x 60 g" for packs, "1 bottle" / "2 bottles" for bottles, as on the price list.
export function packLabel(o: { unit: string; size: number; sizeUnit: string; packs: number }) {
  return o.unit === 'bottle' ? `${o.packs} bottle${o.packs === 1 ? '' : 's'}` : `${o.packs} x ${o.size} ${o.sizeUnit}`
}

const RE = /^([A-Z]+)-([A-Z]+)-(\d{3})-(\d+)([A-Z]+)-P(\d+)$/
export function parseSku(sku: string) {
  const m = RE.exec(sku.toUpperCase())
  return m ? { brand: m[1], category: m[2], number: Number(m[3]), size: Number(m[4]), sizeUnit: m[5].toLowerCase(), packs: Number(m[6]) } : null
}

// Product number within a category: another pack of a product that exists keeps its number;
// a new product gets the next free one.
export function productNumber(existing: { sku: string; name: string }[], category: string, name: string) {
  const inCat = existing.map((e) => ({ ...e, p: parseSku(e.sku) })).filter((e) => e.p?.brand === BRAND && e.p.category === category.toUpperCase())
  const same = inCat.find((e) => e.name.trim().toLowerCase() === name.trim().toLowerCase())
  if (same) return { number: same.p!.number, isNew: false }
  return { number: inCat.reduce((m, e) => Math.max(m, e.p!.number), 0) + 1, isNew: true }
}

// How a product reads on orders, invoices and dropdowns: the pack tells the 1-pack and 4-pack apart.
export const productLabel = (p: { name: string; pack_size?: string | null }) => (p.pack_size ? `${p.name} (${p.pack_size})` : p.name)

// Labels (name + pack) for the products on an order or PO, so each line says which pack it is.
export async function productLabels(db: SupabaseClient, ids: (string | null | undefined)[]) {
  const want = [...new Set(ids.filter(Boolean))] as string[]
  if (!want.length) return new Map<string, string>()
  const { data } = await db.from('products').select('id, name, pack_size').in('id', want)
  return new Map<string, string>(((data ?? []) as { id: string; name: string; pack_size: string | null }[]).map((p) => [p.id, productLabel(p)]))
}
