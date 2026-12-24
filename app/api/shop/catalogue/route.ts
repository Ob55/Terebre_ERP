import { mpesaConfigured } from '@/lib/mpesa/daraja'
import { createAdminClient } from '@/lib/supabase/admin'
import { itemsOnOffer } from '@/lib/shop/catalogue'
import { preflight, reply } from '@/lib/shop/http'

export const OPTIONS = preflight

export async function GET(req: Request) {
  const closed = { open: false, items: [] }
  const offer = mpesaConfigured() ? itemsOnOffer(new URL(req.url).searchParams.get('test')) : []
  if (!offer.length) return reply(req, closed)
  const db = createAdminClient()
  const { data: st } = await db.from('settings').select('shop_open').eq('id', 1).single()
  if (!st?.shop_open) return reply(req, closed)

  const { data: products, error } = await db.from('products').select('id, sku, sell_price, kebs_permit_ref')
    .in('sku', offer.map((t) => t.sku)).eq('active', true).eq('sell_online', true).eq('cleared_for_sale', true).gt('sell_price', 0)
  if (error) return reply(req, { error: 'unavailable' }, 503)
  const { data: stock } = await db.from('v_stock').select('product_id, available').in('product_id', (products ?? []).map((p) => p.id))
  // Teas not listed here are still waiting for their approval.
  const items = offer.flatMap((t) => {
    const p = products?.find((x) => x.sku === t.sku && x.kebs_permit_ref?.trim())
    if (!p) return []
    return [{ slug: t.slug, price: Number(p.sell_price), inStock: Number(stock?.find((s) => s.product_id === p.id)?.available ?? 0) >= 1 }]
  })
  return reply(req, { open: items.length > 0, items })
}
