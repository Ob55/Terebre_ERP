import { mpesaConfigured } from '@/lib/mpesa/daraja'
import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid, preflight, reply } from '@/lib/shop/http'
import { promptOrder } from '@/lib/shop/orders'

export const maxDuration = 30
export const OPTIONS = preflight

// "Try again": a new prompt for the same order.
export async function POST(req: Request, ctx: RouteContext<'/api/shop/orders/[key]/pay'>) {
  const { key } = await ctx.params
  // The order was allowed when it was placed; only a missing M-Pesa setup stops a retry.
  if (!mpesaConfigured()) return reply(req, { error: 'closed' }, 409)
  const order = isUuid(key) ? await promptOrder(createAdminClient(), key) : null
  return order ? reply(req, order) : reply(req, { error: 'not_found' }, 404)
}
