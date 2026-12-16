import { timingSafeEqual } from 'node:crypto'

// Safaricom's published callback source IPs. Enforced only when MPESA_ENFORCE_IP=true,
// otherwise logged, so a changed IP list never silently drops real payments.
const SAFARICOM_IPS = [
  '196.201.214.200', '196.201.214.206', '196.201.213.114', '196.201.214.207', '196.201.214.208',
  '196.201.213.44', '196.201.212.127', '196.201.212.138', '196.201.212.129', '196.201.212.136',
  '196.201.212.74', '196.201.212.69',
]

export function checkCallback(req: Request, token: string): { ok: boolean; reason?: string } {
  const expected = process.env.MPESA_CALLBACK_TOKEN ?? ''
  if (!expected || token.length !== expected.length || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
    return { ok: false, reason: 'bad token' }
  }
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
  const allowed = (process.env.MPESA_ALLOWED_IPS?.split(',').map((s) => s.trim()) ?? SAFARICOM_IPS)
  if (process.env.MPESA_ENV === 'production' && ip && !allowed.includes(ip)) {
    if (process.env.MPESA_ENFORCE_IP === 'true') return { ok: false, reason: `ip ${ip} not allowed` }
    console.warn(`[mpesa] callback from unlisted IP ${ip}`)
  }
  return { ok: true }
}
