import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid, paymentsReady, preflight, reply } from '@/lib/shop/http'
import { promptOrder } from '@/lib/shop/orders'

export const maxDuration = 30
export const OPTIONS = preflight

// "Try again": a new prompt for the same order.
export async function POST(req: Request, ctx: RouteContext<'/api/shop/orders/[key]/pay'>) {
  const { key } = await ctx.params
  if (!paymentsReady()) return reply(req, { error: 'closed' }, 409)
  const order = isUuid(key) ? await promptOrder(createAdminClient(), key) : null
  return order ? reply(req, order) : reply(req, { error: 'not_found' }, 404)
}
