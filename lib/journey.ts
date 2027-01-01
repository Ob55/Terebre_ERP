import type { SupabaseClient } from '@supabase/supabase-js'

// Where a customer is between "pick your goal" and "receive it". Pass the admin client and the signed-in
// customer's own id: every query is limited to it.
type Dn = { id: string; dn_no: string; status: string; delivery_code: string | null; tracking_code: string | null; dispatched_at: string | null; received_at: string | null; created_at: string }
type Order = { id: string; so_no: string; web_key: string | null; created_at: string; invoices: { id: string; status: string; total: number }[]; delivery_notes: Dn[]; appointments: { id: string }[] }
export type Journey = Awaited<ReturnType<typeof getJourney>>

export const DELIVERY: Record<string, { text: string; tone: 'good' | 'wait' | 'bad' }> = {
  pending: { text: 'Being packed', tone: 'wait' }, dispatched: { text: 'Dispatched', tone: 'good' }, out_for_delivery: { text: 'Out for delivery', tone: 'good' },
  delivered: { text: 'Delivered', tone: 'good' }, partial: { text: 'Part delivered', tone: 'wait' }, failed: { text: 'Could not deliver', tone: 'bad' },
}

export async function getJourney(db: SupabaseClient, customerId: string) {
  const [reports, rxs, orders, visits, blocked] = await Promise.all([
    db.from('patient_conditions').select('id, created_at, goals, conditions, feeling, medication, status, called_at, contact_by, contact_time, tries, last_try_at, care_for, person_name')
      .eq('customer_id', customerId).order('created_at', { ascending: false }).limit(1),
    db.from('prescriptions').select('id, created_at, doctor_name').eq('customer_id', customerId).is('cancelled_at', null).order('created_at', { ascending: false }).limit(1),
    db.from('sales_orders').select('id, so_no, web_key, created_at, invoices(id, status, total), delivery_notes(id, dn_no, status, delivery_code, tracking_code, dispatched_at, received_at, created_at), appointments(id)')
      .eq('customer_id', customerId).neq('status', 'cancelled').order('created_at', { ascending: false }).limit(20),
    db.from('appointments').select('id, practitioner, scheduled_at, mode').eq('customer_id', customerId).in('status', ['booked', 'confirmed', 'in_progress']).gte('scheduled_at', new Date().toISOString()).order('scheduled_at').limit(1),
    db.rpc('clinic_first', { p_customer: customerId }),
  ])
  for (const r of [reports, rxs, orders, visits, blocked]) if (r.error) throw new Error(r.error.message)

  const report = reports.data![0] ?? null, visit = visits.data![0] ?? null
  let plan: { id: string; created_at: string; doctor_name: string } | null = rxs.data![0] ?? null
  const mine = (orders.data as unknown as Order[]).filter((o) => !o.appointments.length && o.invoices.some((i) => i.status !== 'void'))
  let order = mine.find((o) => !plan || o.created_at >= plan.created_at) ?? null
  const last = (o: Order | null) => (o ? [...o.delivery_notes].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null : null)

  // A new request after everything was delivered starts a new round.
  if (report && last(order)?.status === 'delivered' && report.created_at > order!.created_at && (!plan || report.created_at > plan.created_at)) { plan = null; order = null }

  const invoice = order?.invoices.find((i) => i.status !== 'void') ?? null, delivery = last(order)
  const paid = invoice?.status === 'paid', sent = !!delivery && ['dispatched', 'out_for_delivery', 'delivered', 'partial'].includes(delivery.status), arrived = delivery?.status === 'delivered'
  const clinicFirst = blocked.data === true
  const next = clinicFirst ? 'clinic' as const
    : arrived ? 'arrived' as const
    : sent ? 'on_the_way' as const
    : paid ? 'packing' as const
    : order ? 'pay' as const
    : plan ? 'plan' as const
    : report?.status === 'called' ? 'preparing' as const
    : report ? 'call' as const
    : visit ? 'visit' as const : 'start' as const

  // Shopping without a plan is allowed; then the first two stages do not apply.
  const own = !!order && !plan && !report
  const steps = [
    ...(own ? [] : [{ label: 'Call booked', done: !!(report || visit || plan) }, { label: 'Plan ready', done: !!plan || paid }]),
    { label: 'Paid', done: paid }, { label: 'Dispatched', done: sent }, { label: 'Delivered', done: arrived },
  ]
  return { next, steps, report, visit, plan, order: order && { id: order.id, so_no: order.so_no, web_key: order.web_key }, invoice, delivery, clinicFirst }
}
