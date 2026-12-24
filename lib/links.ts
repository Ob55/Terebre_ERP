import { createHmac, timingSafeEqual } from 'node:crypto'

// Unguessable links for customers (who have no login): /i/<kind>.<id>.<sig>
type Kind = 'inv' | 'stm' | 'qt' | 'rcpt' | 'dn'

function sign(payload: string) {
  const secret = process.env.LINK_SECRET
  if (!secret) throw new Error('LINK_SECRET is not set')
  return createHmac('sha256', secret).update(payload).digest('base64url').slice(0, 22)
}

export function signedPath(kind: Kind, id: string, extra = '') {
  const payload = [kind, id, extra].filter(Boolean).join('.')
  return `/i/${payload}.${sign(payload)}`
}

export function signedUrl(kind: Kind, id: string, extra = '') {
  return `${process.env.NEXT_PUBLIC_SITE_URL}${signedPath(kind, id, extra)}`
}

// Returns {kind, id, extra} if the token is genuine.
export function verifyToken(token: string): { kind: Kind; id: string; extra?: string } | null {
  const parts = token.split('.')
  if (parts.length < 3) return null
  const sig = parts.pop()!
  const payload = parts.join('.')
  const expected = sign(payload)
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  const [kind, id, extra] = parts
  const valid: Kind[] = ['inv', 'stm', 'qt', 'rcpt', 'dn']
  if (!valid.includes(kind as Kind)) return null
  return { kind: kind as Kind, id, extra }
}

// The private link that shows the KES 1 payment test item on the website.
export const shopTestCode = () => sign('shop-test')
export function isShopTestCode(code: unknown) {
  if (typeof code !== 'string') return false
  const expected = shopTestCode()
  return code.length === expected.length && timingSafeEqual(Buffer.from(code), Buffer.from(expected))
}
