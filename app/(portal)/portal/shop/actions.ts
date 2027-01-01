'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid } from '@/lib/shop/http'
import { orderNotes } from '@/lib/shop/notes'
import { CLINIC_FIRST } from '@/lib/goals'
import { orderStatus, submitCode } from '@/lib/shop/orders'

const ERRORS: Record<string, string> = {
  empty: 'Your basket is empty.',
  quantity: 'You can order 1 to 10 of each product.',
  too_large: 'This order is above the M-Pesa limit of Ksh 250,000. Order less, or call us.',
  too_many_orders: 'You have 3 orders waiting for payment. Pay for one of them first.',
  bad_code: 'Enter the 10-character code from the M-Pesa message.',
  code_used: 'That code was already used for another order. Check it and try again.',
  too_many_codes: 'Too many codes today. Call us and we will help.',
  paid: 'This order is already paid.',
  expired: 'This order has expired. Order again.',
  checking: 'We are still checking your first code.',
}
function explain(message: string) {
  const [, code, item] = /SHOP:([a-z_]+)(?::(.+))?/.exec(message) ?? []
  if (code === 'out_of_stock') return `There is not enough ${item} in stock.`
  if (code === 'unavailable') return `${item || 'A product'} is no longer sold. Remove it and try again.`
  if (code && ERRORS[code]) return ERRORS[code]
  console.error('[portal shop]', message)
  return 'Something went wrong. Try again.'
}

export async function placeOrder(o: { key: string; items: { product_id: string; qty: number }[]; delivery: boolean; address: string }): Promise<{ error: string } | { key: string }> {
  const me = await assertRole('customer')
  if (typeof me === 'string') return { error: me }
  const address = typeof o.address === 'string' ? o.address.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
  if (!isUuid(o.key) || !Array.isArray(o.items) || o.items.some((i) => !isUuid(i?.product_id) || !Number.isInteger(i?.qty))) return { error: 'Something is wrong with this order. Refresh the page.' }
  if (o.delivery && address.length < 5) return { error: 'Enter where we should deliver.' }

  const db = createAdminClient()
  const { data: customer } = await db.from('customers').select('full_name, email').eq('id', me.customer_id!).single()
  if (!customer) return { error: 'Something went wrong. Try again.' }
  if ((await db.rpc('clinic_first', { p_customer: me.customer_id })).data !== false) return { error: CLINIC_FIRST }
  await db.rpc('expire_web_orders')                       // frees stock held by orders nobody paid for
  const { error } = await db.rpc('create_patient_order', {
    p_customer: me.customer_id, p_key: o.key,
    p_notes: orderNotes({ address: o.delivery ? address : null, name: customer.full_name, email: customer.email ?? me.email ?? '' }),
    p_items: o.items.map((i) => ({ product_id: i.product_id, qty: i.qty })),
  })
  if (error) return { error: explain(error.message) }
  revalidatePath('/portal', 'layout')
  return { key: o.key }
}

// Every call checks that the order belongs to the patient who is signed in.
async function ownOrder(key: string) {
  const me = await assertRole('customer')
  if (typeof me === 'string' || !isUuid(key)) return null
  const db = createAdminClient()
  const { data } = await db.from('sales_orders').select('id').eq('web_key', key).eq('customer_id', me.customer_id!).maybeSingle()
  return data ? { db, me } : null
}

export async function sendCode(key: string, typed: string): Promise<{ error?: string }> {
  const own = await ownOrder(key)
  if (!own) return { error: 'We could not find this order.' }
  const code = String(typed).replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z0-9]{10}$/.test(code)) return { error: ERRORS.bad_code }
  const r = await submitCode(own.db, key, code, own.me.full_name)
  if (r.error) return { error: explain(`SHOP:${r.error}`) }
  revalidatePath('/portal', 'layout')
  return {}
}

export async function checkOrder(key: string) {
  const own = await ownOrder(key)
  return own ? orderStatus(own.db, key) : null
}
