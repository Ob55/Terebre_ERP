import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid, preflight, reply } from '@/lib/shop/http'
import { orderStatus } from '@/lib/shop/orders'

export const OPTIONS = preflight

export async function GET(req: Request, ctx: RouteContext<'/api/shop/orders/[key]'>) {
  const { key } = await ctx.params
  const order = isUuid(key) ? await orderStatus(createAdminClient(), key) : null
  return order ? reply(req, order) : reply(req, { error: 'not_found' }, 404)
}
