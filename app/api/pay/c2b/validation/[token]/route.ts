import { checkCallback } from '@/lib/mpesa/guard'

// Accept every payment: unknown references go to the unmatched queue rather than being refused.
export async function POST(req: Request, ctx: RouteContext<'/api/pay/c2b/validation/[token]'>) {
  const { token } = await ctx.params
  if (!checkCallback(req, token).ok) return new Response('Forbidden', { status: 403 })
  return Response.json({ ResultCode: '0', ResultDesc: 'Accepted' })
}
