import { mpesaConfigured } from '@/lib/mpesa/daraja'
import { createAdminClient } from '@/lib/supabase/admin'
import { isKenyanMobile, normalizePhone } from '@/lib/phone'
import { MAX_QTY, itemsOnOffer } from '@/lib/shop/catalogue'
import { isUuid, preflight, reply } from '@/lib/shop/http'
import { UNKNOWN_NAME, orderNotes } from '@/lib/shop/notes'
import { promptOrder, promptsExhausted, submitCode } from '@/lib/shop/orders'

export const maxDuration = 30
export const OPTIONS = preflight

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

// Guest checkout: create the order and its invoice, then send the M-Pesa prompt.
// Body: { key, name, phone, email?, fulfilment: 'pickup' | 'delivery', address?, consent, items: [{ slug, qty }], mpesa_code? }
// With mpesa_code the customer has already paid to the Paybill, so no prompt is sent.
export async function POST(req: Request) {
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return reply(req, { error: 'invalid' }, 400) }
  if (!b || typeof b !== 'object' || b.company_website) return reply(req, { error: 'invalid' }, 400)   // honeypot
  const offer = mpesaConfigured() ? itemsOnOffer() : []
  if (!offer.length) return reply(req, { error: 'closed' }, 409)

  const name = text(b.name, 100), email = text(b.email, 200).toLowerCase(), address = text(b.address, 300)
  const phone = normalizePhone(text(b.phone, 30))
  const code = b.mpesa_code === undefined ? null : text(b.mpesa_code, 40).replace(/\s/g, '').toUpperCase()
  const fields: Record<string, string> = {}
  if (code === null && name.length < 2) fields.name = 'Enter your name.'
  if (!isKenyanMobile(phone)) fields.phone = 'Enter a Kenyan M-Pesa number, e.g. 0712 345 678.'
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'Enter a valid email address.'
  if (code !== null && !/^[A-Z0-9]{10}$/.test(code)) fields.mpesa_code = 'Enter the 10-character code from the M-Pesa message.'
  if (code !== null && !email) fields.email = 'Enter your email so we can send the receipt.'
  if (b.fulfilment !== 'pickup' && b.fulfilment !== 'delivery') fields.fulfilment = 'Choose pick-up or delivery.'
  if (b.fulfilment === 'delivery' && address.length < 5) fields.address = 'Enter where we should deliver.'
  if (b.consent !== true) fields.consent = 'Please confirm so we can process your order.'
  if (Object.keys(fields).length) return reply(req, { error: 'fields', fields }, 422)

  const raw = Array.isArray(b.items) ? (b.items as { slug?: unknown; qty?: unknown }[]) : []
  const items = raw.map((i) => ({ tea: offer.find((t) => t.slug === i?.slug), qty: i?.qty }))
  if (!isUuid(b.key) || !items.length || new Set(items.map((i) => i.tea)).size !== items.length
      || items.some((i) => !i.tea || !Number.isInteger(i.qty) || Number(i.qty) < 1 || Number(i.qty) > MAX_QTY)) {
    return reply(req, { error: 'invalid' }, 400)
  }

  const db = createAdminClient()
  if (code !== null) {
    // Before the order is saved, unless this is the same request sent again.
    const [{ data: used }, { data: again }] = await Promise.all([
      db.rpc('payment_code_used', { p_code: code }), db.from('sales_orders').select('id').eq('web_key', b.key).maybeSingle(),
    ])
    if (used && !again) return reply(req, { error: 'code_used' }, 409)
  } else if (await promptsExhausted(db, phone)) return reply(req, { error: 'too_many_prompts' }, 429)
  await db.rpc('expire_web_orders')

  const { error } = await db.rpc('create_web_order', { p: {
    web_key: b.key, name: name || UNKNOWN_NAME, phone, email,
    notes: orderNotes({ address: b.fulfilment === 'delivery' ? address : null, name, email }),
    items: items.map((i) => ({ sku: i.tea!.sku, label: i.tea!.label, qty: i.qty })),
  } })
  if (error) {
    const [, code, item] = /^SHOP:([a-z_]+)(?::(.+))?$/.exec(error.message) ?? []
    if (code) return reply(req, { error: code, item: item?.replace(/, 60 g$/, '') }, 409)
    console.error('[shop] order failed', error.message)
    return reply(req, { error: 'server' }, 500)
  }
  if (code !== null) {
    const r = await submitCode(db, b.key, code, name)
    return r.order ? reply(req, r.order) : reply(req, { error: r.error }, 409)
  }
  return reply(req, await promptOrder(db, b.key))
}
