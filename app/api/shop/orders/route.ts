import { createAdminClient } from '@/lib/supabase/admin'
import { isKenyanMobile, normalizePhone } from '@/lib/phone'
import { MAX_QTY, TEAS } from '@/lib/shop/catalogue'
import { isUuid, paymentsReady, preflight, reply } from '@/lib/shop/http'
import { promptOrder, promptsExhausted } from '@/lib/shop/orders'

export const maxDuration = 30
export const OPTIONS = preflight

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

// Guest checkout: create the order and its invoice, then send the M-Pesa prompt.
// Body: { key, name, phone, email?, fulfilment: 'pickup' | 'delivery', address?, consent, items: [{ slug, qty }] }
export async function POST(req: Request) {
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return reply(req, { error: 'invalid' }, 400) }
  if (!b || typeof b !== 'object' || b.company_website) return reply(req, { error: 'invalid' }, 400)   // honeypot
  if (!paymentsReady()) return reply(req, { error: 'closed' }, 409)

  const name = text(b.name, 100), email = text(b.email, 200).toLowerCase(), address = text(b.address, 300)
  const phone = normalizePhone(text(b.phone, 30))
  const fields: Record<string, string> = {}
  if (name.length < 2) fields.name = 'Enter your name.'
  if (!isKenyanMobile(phone)) fields.phone = 'Enter a Kenyan M-Pesa number, e.g. 0712 345 678.'
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'Enter a valid email address.'
  if (b.fulfilment !== 'pickup' && b.fulfilment !== 'delivery') fields.fulfilment = 'Choose pick-up or delivery.'
  if (b.fulfilment === 'delivery' && address.length < 5) fields.address = 'Enter where we should deliver.'
  if (b.consent !== true) fields.consent = 'Please confirm so we can process your order.'
  if (Object.keys(fields).length) return reply(req, { error: 'fields', fields }, 422)

  const raw = Array.isArray(b.items) ? (b.items as { slug?: unknown; qty?: unknown }[]) : []
  const items = raw.map((i) => ({ tea: TEAS.find((t) => t.slug === i?.slug), qty: i?.qty }))
  if (!isUuid(b.key) || !items.length || new Set(items.map((i) => i.tea)).size !== items.length
      || items.some((i) => !i.tea || !Number.isInteger(i.qty) || Number(i.qty) < 1 || Number(i.qty) > MAX_QTY)) {
    return reply(req, { error: 'invalid' }, 400)
  }

  const db = createAdminClient()
  if (await promptsExhausted(db, phone)) return reply(req, { error: 'too_many_prompts' }, 429)
  await db.rpc('expire_web_orders')

  const { error } = await db.rpc('create_web_order', { p: {
    web_key: b.key, name, phone, email,
    notes: [
      b.fulfilment === 'delivery' ? `Online order. DELIVER to: ${address}. Delivery fee to be agreed.` : 'Online order. PICK-UP at Sharp Center, Muthaiga.',
      `Name given: ${name}.`, email && `Email given: ${email}.`,
    ].filter(Boolean).join(' '),
    items: items.map((i) => ({ sku: i.tea!.sku, label: i.tea!.label, qty: i.qty })),
  } })
  if (error) {
    const [, code, item] = /^SHOP:([a-z_]+)(?::(.+))?$/.exec(error.message) ?? []
    if (code) return reply(req, { error: code, item: item?.replace(/, 60 g$/, '') }, 409)
    console.error('[shop] order failed', error.message)
    return reply(req, { error: 'server' }, 500)
  }
  return reply(req, await promptOrder(db, b.key))
}
