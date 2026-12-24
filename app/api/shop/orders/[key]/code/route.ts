import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid, preflight, reply } from '@/lib/shop/http'
import { submitCode } from '@/lib/shop/orders'

export const OPTIONS = preflight

// Another M-Pesa code for an order, after staff could not find the first one.
export async function POST(req: Request, ctx: RouteContext<'/api/shop/orders/[key]/code'>) {
  const { key } = await ctx.params
  const b = await req.json().catch(() => null)
  const code = typeof b?.mpesa_code === 'string' ? b.mpesa_code.replace(/\s/g, '').toUpperCase().slice(0, 40) : ''
  if (!isUuid(key)) return reply(req, { error: 'not_found' }, 404)
  if (!/^[A-Z0-9]{10}$/.test(code)) return reply(req, { error: 'bad_code' }, 422)
  const r = await submitCode(createAdminClient(), key, code, '')
  return r.order ? reply(req, r.order) : reply(req, { error: r.error }, r.error === 'not_found' ? 404 : 409)
}
