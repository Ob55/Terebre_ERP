import { after } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { stkPush } from '@/lib/mpesa/daraja'
import { finishPayment, settleStk } from '@/lib/mpesa/settle'

// Safaricom reports a payment within seconds. After this long without it, ask the customer to check the code.
const CODE_WAIT_MS = 40_000
const PROMPTS_PER_PHONE = 3
const WINDOW_MS = 10 * 60_000

type Prompt = {
  status: string; result_code: number | null; mpesa_receipt: string | null
  phone: string; checkout_request_id: string | null; created_at: string
}
type Code = { id: string; code: string; status: string; created_at: string }
type Invoice = {
  id: string; invoice_no: string; total: number; amount_paid: number; status: string
  invoice_lines: { description: string; qty: number; line_total: number }[]; stk_requests: Prompt[]
}

async function load(db: SupabaseClient, key: string) {
  const { data, error } = await db.from('sales_orders')
    .select(`id, so_no, status, customers(phone), payment_codes(id, code, status, created_at), invoices(id, invoice_no, total, amount_paid, status,
             invoice_lines(description, qty, line_total), stk_requests(status, result_code, mpesa_receipt, phone, checkout_request_id, created_at))`)
    .eq('web_key', key).eq('source', 'web').maybeSingle()
  if (error) throw new Error(error.message)
  const inv = (data?.invoices as unknown as Invoice[] | undefined)?.[0]
  if (!data || !inv) return null
  const prompts = [...inv.stk_requests].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const codes = [...(data.payment_codes as unknown as Code[])].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return { id: data.id as string, soNo: data.so_no as string, status: data.status as string, inv, prompts, codes,
           phone: (data.customers as unknown as { phone: string }).phone }
}
type Order = NonNullable<Awaited<ReturnType<typeof load>>>

function stateOf(o: Order) {
  if (o.inv.status === 'paid' || o.prompts.some((p) => p.status === 'success')) return 'paid'
  if (o.status === 'cancelled' || o.inv.status === 'void') return 'expired'
  const last = o.prompts[0], code = o.codes[0]
  if (code?.status === 'pending') return 'checking'
  if (code?.status === 'rejected' && !(last && last.created_at > code.created_at)) return 'code_rejected'
  if (!last) return 'unpaid'
  return last.status === 'sent' ? 'waiting' : last.status === 'cancelled' ? 'cancelled' : 'failed'
}

const REASON: Record<number, string> = { 1: 'insufficient_funds', 1037: 'timeout', 2001: 'wrong_pin' }

// What the order page may show. The link can be forwarded, so no name, phone, email or address.
function view(o: Order) {
  const state = stateOf(o)
  return {
    state, orderNo: o.soNo, total: Number(o.inv.total),
    reason: state === 'failed' ? REASON[o.prompts[0]?.result_code ?? -1] ?? null : null,
    receipt: o.prompts.find((p) => p.status === 'success')?.mpesa_receipt ?? o.codes.find((c) => c.status === 'confirmed')?.code ?? null,
    items: o.inv.invoice_lines.map((l) => ({ name: l.description, qty: Number(l.qty), total: Number(l.line_total) })),
  }
}

// Atomic "at most once every `seconds`" for one order, shared by all server instances.
async function claim(db: SupabaseClient, id: string, column: 'web_prompt_at' | 'web_checked_at', seconds: number) {
  const cutoff = new Date(Date.now() - seconds * 1000).toISOString()
  const { data } = await db.from('sales_orders').update({ [column]: new Date().toISOString() })
    .eq('id', id).or(`${column}.is.null,${column}.lt.${cutoff}`).select('id')
  return Boolean(data?.length)
}

// Does Safaricom report our Paybill payments to us? If not, staff confirm codes by hand.
async function paybillConnected(db: SupabaseClient) {
  const { data } = await db.from('settings').select('paybill_auto_at').eq('id', 1).single()
  return Boolean(data?.paybill_auto_at)
}

export async function orderStatus(db: SupabaseClient, key: string) {
  let o = await load(db, key)
  if (!o) return null
  // Don't wait for the callback: after 8 seconds ask Safaricom too, at most every 5 seconds.
  if (stateOf(o) === 'checking') {
    // The payment may have landed at the same moment as the code, so look again on every check.
    const code = o.codes[0]
    const { data: pay } = await db.from('payments').select('id').eq('mpesa_trans_id', code.code).eq('match_status', 'unmatched').maybeSingle()
    if (pay) {
      const { data: paymentId } = await db.rpc('confirm_payment_code', { p_id: code.id })
      if (paymentId) { after(() => finishPayment(db, paymentId)); return view((await load(db, key)) ?? o) }
    }
    if (Date.now() - Date.parse(code.created_at) > CODE_WAIT_MS && await paybillConnected(db)) return { ...view(o), state: 'code_not_found' }
  }
  const last = o.prompts[0]
  if (stateOf(o) === 'waiting' && last.checkout_request_id && Date.now() - Date.parse(last.created_at) > 8_000
      && await claim(db, o.id, 'web_checked_at', 5)) {
    await settleStk(db, last.checkout_request_id)
    o = (await load(db, key)) ?? o
  }
  return view(o)
}

export async function promptsExhausted(db: SupabaseClient, phone: string) {
  const { count } = await db.from('stk_requests').select('id', { count: 'exact', head: true })
    .eq('phone', phone).gt('created_at', new Date(Date.now() - WINDOW_MS).toISOString())
  return (count ?? 0) >= PROMPTS_PER_PHONE
}

// Send the M-Pesa prompt for an order, unless it is paid, expired or already has one open.
export async function promptOrder(db: SupabaseClient, key: string) {
  let o = await load(db, key)
  if (!o) return null
  const last = o.prompts[0]
  if (stateOf(o) === 'waiting' && last.checkout_request_id) {
    // Never a second prompt while the first might still be paid.
    if (await claim(db, o.id, 'web_checked_at', 5)) {
      await settleStk(db, last.checkout_request_id)
      o = (await load(db, key)) ?? o
    }
  }
  if (['paid', 'expired', 'waiting', 'checking'].includes(stateOf(o))) return view(o)
  if (await promptsExhausted(db, o.phone)) return { ...view(o), error: 'too_many_prompts' }
  if (!(await claim(db, o.id, 'web_prompt_at', 20))) return { ...view(o), error: 'wait' }

  const amount = Math.ceil(Number(o.inv.total) - Number(o.inv.amount_paid))
  try {
    const r = await stkPush(o.phone, amount, o.inv.invoice_no)
    const { error } = await db.from('stk_requests').insert({
      invoice_id: o.inv.id, account_ref: o.inv.invoice_no, phone: o.phone, amount,
      merchant_request_id: r.MerchantRequestID, checkout_request_id: r.CheckoutRequestID,
    })
    if (error) throw new Error(`prompt sent but not saved: ${error.message}`)
  } catch (e) {
    console.error(`[shop] prompt for ${o.soNo} failed:`, e instanceof Error ? e.message : e)
    return { ...view(o), error: 'prompt_failed' }
  }
  return view((await load(db, key)) ?? o)
}

// The customer paid to the Paybill and typed the M-Pesa code. Confirmed at once if Safaricom already sent us
// that payment; otherwise staff confirm it under Payments > To confirm. Returns the order, or an error code.
export async function submitCode(db: SupabaseClient, key: string, code: string, name: string) {
  const { data: paymentId, error } = await db.rpc('submit_payment_code', { p_key: key, p_code: code, p_name: name })
  if (error) {
    const shop = /^SHOP:([a-z_]+)/.exec(error.message)?.[1] ?? (error.code === '23505' ? 'code_used' : null)
    if (!shop) console.error('[shop] payment code failed', error.message)
    return { error: shop ?? 'server' }
  }
  const o = await load(db, key)
  if (!o) return { error: 'not_found' }
  if (paymentId) after(() => finishPayment(db, paymentId))
  else if (!(await paybillConnected(db))) await db.rpc('notify_staff', {
    p_title: `Check M-Pesa code ${code}`,
    p_body: `${o.soNo}: ${name || 'A customer'} says they paid KES ${Number(o.inv.total).toLocaleString()} to the Paybill. Find the code on the M-Pesa statement, then confirm it.`,
    p_link: '/payments?tab=confirm',
  })
  return { order: view(o) }
}
