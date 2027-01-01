import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { notify, smsConfigured } from '@/lib/notify'
import { reminder } from '@/lib/notify/templates'
import { money } from '@/lib/format'
import { settleStk } from '@/lib/mpesa/settle'

export const maxDuration = 60

function authorized(req: Request) {
  const expected = `Bearer ${process.env.CRON_SECRET ?? ''}`
  const got = req.headers.get('authorization') ?? ''
  return !!process.env.CRON_SECRET && got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected))
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}

// Vercel Cron, once a day (vercel.json): overdue flags, SMS reminders, unmatched-payment digest.
export async function GET(req: Request) {
  if (!authorized(req)) return new Response('Unauthorized', { status: 401 })
  const db = createAdminClient()
  const t = today()
  const summary: Record<string, unknown> = { date: t }

  // 0. Online shop: find out what happened to prompts that never got a callback, then cancel unpaid
  // orders. Before the reminders, so shoppers who left are never chased for payment.
  const { data: pending } = await db.from('stk_requests')
    .select('checkout_request_id, invoices!inner(sales_orders!inner(source))')
    .eq('status', 'sent').eq('invoices.sales_orders.source', 'web').not('checkout_request_id', 'is', null).limit(50)
  await Promise.all((pending ?? []).map((k) => settleStk(db, k.checkout_request_id as string)))
  const { data: expired, error: xErr } = await db.rpc('expire_web_orders')
  summary.web_orders_expired = xErr ? `error: ${xErr.message}` : expired

  // 1. Overdue
  const { data: overdue, error: oErr } = await db.rpc('mark_overdue')
  summary.marked_overdue = oErr ? `error: ${oErr.message}` : overdue

  // 2. Reminders: settings.reminder_days are offsets from the due date (-2 = day 5, 0 = due day, 3 = day 10).
  const { data: st } = await db.from('settings').select('company_name, paybill_no, reminder_days, late_sub_credit').eq('id', 1).single()
  const offsets: number[] = st?.reminder_days ?? [-2, 0, 3]
  const dueDates = offsets.map((o) => ({ o, due: addDays(t, -o) }))
  const { data: open } = await db.from('v_invoice_balance')
    .select('id, invoice_no, due_date, balance, customer_name, phone, status')
    .in('status', ['unpaid', 'part_paid', 'overdue'])
    .in('due_date', dueDates.map((d) => d.due))
    .gt('balance', 0)
  let sent = 0
  // Reminders go by SMS only: while it is off none are marked as sent.
  for (const inv of smsConfigured() ? open ?? [] : []) {
    const o = dueDates.find((d) => d.due === inv.due_date)!.o
    const type = `due${o >= 0 ? '+' : ''}${o}`
    // Insert first: the unique (invoice, type, channel) row guarantees one reminder even if cron runs twice.
    const { data: claimed } = await db.from('reminders')
      .upsert({ invoice_id: inv.id, type, channel: 'sms' }, { onConflict: 'invoice_id,type,channel', ignoreDuplicates: true })
      .select('id')
    if (!claimed?.length) continue
    const kind = o < 0 ? 'before' : o === 0 ? 'due' : 'overdue'
    await notify({
      channel: 'sms', to: inv.phone, template: `reminder_${kind}`, related: { table: 'invoices', id: inv.id },
      body: reminder(kind, inv, Number(inv.balance), inv.customer_name, st?.paybill_no ?? null, st?.company_name ?? 'Terebra'),
    })
    sent++
  }
  summary.reminders_sent = sent

  // 3. Unmatched payments older than 24 hours: email digest to Admin and Lead.
  const cutoff = new Date(Date.now() - 24 * 3600_000).toISOString()
  const { data: unmatched } = await db.from('payments')
    .select('mpesa_trans_id, reference, amount, payer_name, bill_ref, received_at')
    .eq('match_status', 'unmatched').lt('received_at', cutoff).order('received_at')
  summary.unmatched_over_24h = unmatched?.length ?? 0
  if (unmatched?.length) {
    const { data: staff } = await db.from('profiles').select('email').in('role', ['admin', 'lead']).eq('active', true)
    const threeDays = Date.now() - 3 * 24 * 3600_000
    const lines = unmatched.map((p) =>
      `${new Date(p.received_at).getTime() < threeDays ? '[3+ days, Admin] ' : ''}${p.mpesa_trans_id ?? p.reference}  ${money(p.amount)}  ${p.payer_name ?? ''}  ref "${p.bill_ref ?? ''}"`)
    const body = `${unmatched.length} payment(s) still unmatched after 24 hours:\n\n${lines.join('\n')}\n\nMatch them at ${process.env.NEXT_PUBLIC_SITE_URL}/payments?tab=unmatched`
    await Promise.all((staff ?? []).filter((s) => s.email).map((s) =>
      notify({ channel: 'email', to: s.email!, subject: `${unmatched.length} unmatched payment(s)`, body, template: 'unmatched_digest' })
    ))
  }
  // 4. Subscription renewals and late-shipment credits (6.19.10).
  const lateCreditAmount = Number(st?.late_sub_credit ?? 500)
  const { data: dueSubs } = await db.from('subscriptions')
    .select('id, customer_id, product_id, qty, interval_days, next_due, customers(full_name, phone)')
    .eq('status', 'active')
    .lte('next_due', t)
  const tMs = new Date(t).getTime()
  const creditRows = (dueSubs ?? [])
    .map((sub) => ({ sub, daysLate: Math.floor((tMs - new Date(sub.next_due).getTime()) / 86_400_000) }))
    .filter(({ daysLate }) => daysLate > 2 && lateCreditAmount > 0)
    .map(({ sub, daysLate }) => ({
      subscription_id: sub.id, customer_id: sub.customer_id,
      amount: lateCreditAmount, reason: `Late shipment (${daysLate} days)`,
    }))
  const ops: PromiseLike<unknown>[] = (dueSubs ?? []).map((sub): PromiseLike<unknown> =>
    db.from('subscriptions').update({ next_due: addDays(sub.next_due, sub.interval_days) }).eq('id', sub.id)
  )
  if (creditRows.length) ops.push(db.from('subscription_credits').insert(creditRows) as PromiseLike<unknown>)
  await Promise.all(ops)
  summary.subscriptions_renewed = dueSubs?.length ?? 0
  summary.late_credits_issued = creditRows.length

  // 5. Expire vouchers past their expiry date.
  const { data: expiredVouchers } = await db.from('gift_vouchers')
    .update({ status: 'expired' })
    .eq('status', 'active')
    .lt('expires_at', new Date().toISOString())
    .select('id')
  summary.vouchers_expired = expiredVouchers?.length ?? 0

  // 6. Expire memberships past their end date.
  const { data: expiredMemberships } = await db.from('memberships')
    .update({ status: 'expired' })
    .eq('status', 'active')
    .lt('end_date', t)
    .select('id')
  summary.memberships_expired = expiredMemberships?.length ?? 0

  return Response.json(summary)
}
