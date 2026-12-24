import { isSandbox, mpesaConfigured } from '@/lib/mpesa/daraja'

// Only the website may call the shop endpoints from a browser.
export const origins = () => (process.env.SHOP_ORIGINS || 'https://www.terebra.africa,https://terebra.africa')
  .split(',').map((s) => s.trim()).filter(Boolean)

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  return {
    Vary: 'Origin', 'Cache-Control': 'no-store',
    ...(origins().includes(origin) && { 'Access-Control-Allow-Origin': origin }),
  }
}

export const reply = (req: Request, body: unknown, status = 200) => Response.json(body, { status, headers: cors(req) })

export const preflight = (req: Request) => new Response(null, {
  status: 204,
  headers: { ...cors(req), 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
})

// The live site must never take sandbox "payments" for real goods (only for the KES 1 test item).
export const paymentsReady = () => mpesaConfigured() && !(process.env.VERCEL_ENV === 'production' && isSandbox())

export const isUuid = (s: unknown): s is string =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
