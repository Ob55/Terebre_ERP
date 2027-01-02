import Link from 'next/link'
import {
  AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, Calendar, CalendarCheck2, ClipboardCheck,
  CreditCard, DollarSign, FileWarning, MessageSquareWarning, PackageCheck, Phone, Plus, ShieldAlert,
  Smartphone, Star, TrendingUp, UserPlus, type LucideIcon,
} from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { AgentDashboard } from './agent-dashboard'
import { RiderDashboard } from './rider-dashboard'
import { CareDashboard } from './care-dashboard'
import { FinanceDashboard } from './finance-dashboard'
import { ProcessPaymentButton } from '@/components/process-payment'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/status-badge'

export const metadata = { title: 'Dashboard' }

type Dash = {
  sales_week: number; sales_month: number; cash_week: number; cash_month: number
  receivables: number; receivables_overdue: number; owed_to_suppliers: number
  low_stock_count: number; unmatched_payments: number; open_pos: Record<string, number>
}

const APPT_MODES: Record<string, string> = {
  in_person_nyeri: 'Nyeri', in_person_nairobi: 'Nairobi', phone: 'Phone', video: 'Video',
}

const WEEKS = 12
const DAY = 86_400_000
const kesCompact = new Intl.NumberFormat('en-KE', { notation: 'compact', maximumFractionDigits: 1 })
const whole = (n: number) => 'Ksh ' + Math.round(n).toLocaleString('en-KE')
const short = new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const num = (n: number) => Math.round(n).toLocaleString('en-KE')

function todayEat() {
  const isoStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  return new Date(isoStr + 'T00:00:00Z')
}
const iso = (d: Date) => d.toISOString().slice(0, 10)
const eatDate = (ts: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(ts))

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-KE', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Nairobi' }).format(new Date()))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function pct(now: number, before: number) {
  if (!before) return null
  return Math.round(((now - before) / before) * 100)
}

async function safeCount(builder: PromiseLike<{ count: number | null }> | { then: (fn: (v: { count: number | null }) => void) => void }): Promise<number> {
  try { return ((await (builder as PromiseLike<{ count: number | null }>))).count ?? 0 } catch { return 0 }
}
async function safeQuery<T = unknown>(builder: PromiseLike<{ data: T | null }> | { then: (fn: (v: { data: T | null }) => void) => void }): Promise<T | null> {
  try { return (await (builder as PromiseLike<{ data: T | null }>)).data } catch { return null }
}

// ------------------------------------------------------------------------------------------------ pieces
const card = 'min-w-0 rounded-2xl border border-black/[0.06] bg-card shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

function Sparkline({ values, tone }: { values: number[]; tone: 'green' | 'dark' }) {
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => [(i / Math.max(values.length - 1, 1)) * 100, 30 - (v / max) * 26])
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const stroke = tone === 'green' ? '#5FA83A' : '#111714'
  const id = `spark-${tone}`
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-10 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={stroke} stopOpacity="0.18" />
          <stop offset="1" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,32 ${line} 100,32`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="1.75" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-muted-foreground">No data last month</span>
  const up = value >= 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
      up ? 'bg-[#E8F6DF] text-[#2F6B17]' : 'bg-red-50 text-red-700')}>
      <Icon className="size-3.5" />{Math.abs(value)}%
    </span>
  )
}

function Kpi({ label, value, href, children, className }: {
  label: string; value: string; href: string; children?: React.ReactNode; className?: string
}) {
  return (
    <Link href={href} className={cn(card, 'group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:shadow-md', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <ArrowRight className="size-4 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground" />
      </div>
      <p className="mt-2 font-heading text-[1.65rem] font-semibold leading-none tracking-tight tabular-nums">{value}</p>
      {children}
    </Link>
  )
}

function CardHead({ title, sub, href, linkLabel = 'View all' }: { title: string; sub?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          {linkLabel} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  )
}

function AttentionItem({ icon: Icon, count, label, href, tone }: {
  icon: LucideIcon; count: number; label: string; href: string; tone: 'red' | 'amber' | 'blue' | 'green'
}) {
  const tones = {
    red: 'bg-red-50 text-red-600', amber: 'bg-amber-50 text-amber-600',
    blue: 'bg-sky-50 text-sky-600', green: 'bg-[#E8F6DF] text-[#3F7A22]',
  }
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/70">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', count ? tones[tone] : 'bg-muted text-muted-foreground')}>
          <Icon className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1 text-sm">{label}</span>
        <span className={cn('font-heading text-lg font-semibold tabular-nums', !count && 'text-muted-foreground')}>{count}</span>
        <ArrowRight className="size-4 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
      </Link>
    </li>
  )
}

function AlertPill({ icon: Icon, count, label, href }: { icon: LucideIcon; count: number; label: string; href: string }) {
  if (!count) return null
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100">
      <Icon className="size-3.5" />
      <span className="font-semibold tabular-nums">{count}</span>
      <span>{label}</span>
    </Link>
  )
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-background px-4 py-3 neu-inset">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  )
}

const AGEING = [
  { key: 'not_due', label: 'Not yet due', color: '#94D769' },
  { key: 'd1_7', label: '1\u20137 days late', color: '#F2C14E' },
  { key: 'd8_30', label: '8\u201330 days late', color: '#EE8B3A' },
  { key: 'd30_plus', label: 'Over 30 days late', color: '#DC2626' },
] as const

// ------------------------------------------------------------------------------------------------ page
export default async function DashboardPage() {
  const profile = await requireRole('admin', 'lead', 'viewer', 'agent', 'rider', 'finance', 'care')
  if (profile.role === 'agent') return <AgentDashboard agentUserId={profile.id} />
  if (profile.role === 'rider') return <RiderDashboard riderUserId={profile.id} />
  if (profile.role === 'care') return <CareDashboard name={profile.full_name} />
  if (profile.role === 'finance') return <FinanceDashboard />
  const canWrite = profile.role !== 'viewer'
  const supabase = await createClient()

  const today = todayEat()
  const dow = (today.getUTCDay() + 6) % 7
  const weekStart = new Date(today.getTime() - dow * DAY)
  const since = new Date(weekStart.getTime() - (WEEKS - 1) * 7 * DAY)
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
  const prevMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1))
  const prevSameDay = new Date(Math.min(
    prevMonthStart.getTime() + (today.getUTCDate() - 1) * DAY,
    monthStart.getTime() - DAY,
  ))
  const from = since < prevMonthStart ? since : prevMonthStart
  const ninetyDaysAgo = new Date(today.getTime() - 90 * DAY)
  const threeDaysAgo = new Date(today.getTime() - 3 * DAY)
  const twoDaysAgo = new Date(today.getTime() - 2 * DAY)
  const oneDayAgo = new Date(today.getTime() - 1 * DAY)
  const sixtyDaysAhead = new Date(today.getTime() + 60 * DAY)
  const quarterStart = new Date(Date.UTC(today.getUTCFullYear(), Math.floor(today.getUTCMonth() / 3) * 3, 1))

  // ---- existing queries
  const [dash, inv, pay, ageing, recentInv, recentPay, low, top, overdueCount, siToApprove] = await Promise.all([
    supabase.from('v_dashboard').select('*').single(),
    supabase.from('invoices').select('invoice_date, total').neq('status', 'void').gte('invoice_date', iso(from)),
    supabase.from('payments').select('received_at, amount').neq('match_status', 'void').gte('received_at', iso(from) + 'T00:00:00+03:00'),
    supabase.from('v_receivables_ageing').select('not_due, d1_7, d8_30, d30_plus, total'),
    supabase.from('v_invoice_balance').select('id, invoice_no, customer_name, invoice_date, total, balance, status')
      .order('invoice_no', { ascending: false }).limit(6),
    supabase.from('payments').select('id, amount, received_at, payer_name, mpesa_trans_id, reference, method, match_status, customers(full_name)')
      .order('received_at', { ascending: false }).limit(6),
    supabase.from('v_stock').select('product_id, name, available, low_stock_level, unit')
      .eq('active', true).eq('is_low', true).order('available').limit(4),
    supabase.from('invoice_lines').select('description, qty, line_total, invoices!inner(invoice_date, status)')
      .gte('invoices.invoice_date', iso(monthStart)).neq('invoices.status', 'void'),
    supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('status', 'overdue'),
    supabase.from('supplier_invoices').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
  ])

  // ---- new queries for expanded dashboard
  const [
    totalCustomers, newCustomersMonth, complaintsMonth, openComplaints1d,
    ratingsData, activeSubsData, expiringBatchesData, expensesMonth,
    supplierPaymentsMonth, adverseEventsOpen, overdue14d, stalePOs,
    unmatched3d, productMargins, customerSources, todayAppts,
    frNoReply, deliveriesToMake,
    upcomingApptsData, custWithApptsData,
    introTotal, introConverted,
    activeCustomersRes, repeatRes, patientsToCall,
  ] = await Promise.all([
    safeCount(supabase.from('customers').select('id', { count: 'exact', head: true }).eq('active', true)),
    safeCount(supabase.from('customers').select('id', { count: 'exact', head: true }).gte('created_at', iso(monthStart) + 'T00:00:00+03:00')),
    safeCount(supabase.from('complaints').select('id', { count: 'exact', head: true }).gte('created_at', iso(monthStart) + 'T00:00:00+03:00')),
    safeCount(supabase.from('complaints').select('id', { count: 'exact', head: true }).eq('status', 'open').lte('created_at', iso(oneDayAgo) + 'T00:00:00+03:00')),
    safeQuery(supabase.from('ratings').select('product_rating, delivery_rating').limit(500)),
    safeQuery(supabase.from('subscriptions').select('id, qty, products(sell_price)').eq('status', 'active')),
    safeQuery(supabase.from('batches').select('id, batch_no, product_id, expiry_date, qty_remaining, products(name)').gte('expiry_date', iso(today)).lte('expiry_date', iso(sixtyDaysAhead)).gt('qty_remaining', 0).order('expiry_date').limit(5)),
    safeQuery(supabase.from('expenses').select('amount').gte('expense_date', iso(monthStart)).in('status', ['approved', 'paid'])),
    safeQuery(supabase.from('supplier_payments').select('amount').gte('txn_date', iso(monthStart))),
    safeCount(supabase.from('adverse_events').select('id', { count: 'exact', head: true }).is('resolved_at', null)),
    safeCount(supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('status', 'overdue').lte('due_date', iso(new Date(today.getTime() - 14 * DAY)))),
    safeCount(supabase.from('purchase_orders').select('id', { count: 'exact', head: true }).eq('status', 'submitted').lte('created_at', iso(twoDaysAgo) + 'T00:00:00+03:00')),
    safeCount(supabase.from('payments').select('id', { count: 'exact', head: true }).eq('match_status', 'unmatched').lte('received_at', iso(threeDaysAgo) + 'T00:00:00+03:00')),
    safeQuery(supabase.from('products').select('id, name, sku, cost_price, sell_price').eq('active', true).gt('sell_price', 0).order('sell_price', { ascending: false }).limit(50)),
    safeQuery(supabase.from('customers').select('source').gte('created_at', iso(monthStart) + 'T00:00:00+03:00').not('source', 'is', null)),
    safeCount(supabase.from('appointments').select('id', { count: 'exact', head: true }).gte('scheduled_at', iso(today) + 'T00:00:00+03:00').lt('scheduled_at', iso(new Date(today.getTime() + DAY)) + 'T00:00:00+03:00').in('status', ['booked', 'confirmed'])),
    safeCount(supabase.from('formulation_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending').lte('created_at', iso(threeDaysAgo) + 'T00:00:00+03:00')),
    safeCount(supabase.from('sales_orders').select('id', { count: 'exact', head: true }).in('status', ['confirmed', 'processing'])),
    safeQuery(supabase.from('appointments').select('id, appointment_no, scheduled_at, mode, practitioner, status, customers(full_name, customer_no)')
      .gte('scheduled_at', iso(today) + 'T00:00:00+03:00').in('status', ['booked', 'confirmed']).order('scheduled_at').limit(8)),
    safeQuery(supabase.from('customers').select('id, full_name, customer_no, phone, created_at, appointments(id)')
      .eq('active', true).not('onboarded_at', 'is', null)
      .order('created_at', { ascending: false }).limit(50)),
    safeCount(supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('is_free_intro', true).gte('scheduled_at', iso(quarterStart) + 'T00:00:00+03:00')),
    safeCount(supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('is_free_intro', true).eq('converted_to_sale', true).gte('scheduled_at', iso(quarterStart) + 'T00:00:00+03:00')),
    safeQuery<Array<{ customer_id: string }>>(supabase.from('invoices').select('customer_id').in('status', ['paid', 'part_paid']).gte('invoice_date', iso(ninetyDaysAgo))),
    safeQuery<Array<{ customer_id: string }>>(supabase.from('invoices').select('customer_id').in('status', ['paid', 'part_paid'])),
    safeCount(supabase.from('patient_conditions').select('id', { count: 'exact', head: true }).eq('status', 'waiting')),
  ])
  const introConversionRate = introTotal > 0 ? Math.round((introConverted / introTotal) * 100) : 0
  const activeCustomerIds = new Set((activeCustomersRes ?? []).map((r) => r.customer_id))
  const activeCustomers = activeCustomerIds.size
  const custOrderCounts: Record<string, number> = {}
  for (const r of (repeatRes ?? []) as Array<{ customer_id: string }>) {
    custOrderCounts[r.customer_id] = (custOrderCounts[r.customer_id] ?? 0) + 1
  }
  const payingCustomers = Object.keys(custOrderCounts).length
  const repeatCustomers = Object.values(custOrderCounts).filter((c) => c >= 2).length
  const repeatRate = payingCustomers ? Math.round((repeatCustomers / payingCustomers) * 100) : 0

  // ---- compute derived values
  const d = (dash.data ?? {}) as Dash
  const invRows = (inv.data ?? []).map((r) => ({ day: r.invoice_date as string, amount: Number(r.total) }))
  const payRows = (pay.data ?? []).map((r) => ({ day: eatDate(r.received_at as string), amount: Number(r.amount) }))

  const weeks = Array.from({ length: WEEKS }, (_, i) => new Date(since.getTime() + i * 7 * DAY))
  const bucket = (rows: { day: string; amount: number }[]) => {
    const out = new Array(WEEKS).fill(0)
    for (const r of rows) {
      const idx = Math.floor((new Date(r.day + 'T00:00:00Z').getTime() - since.getTime()) / (7 * DAY))
      if (idx >= 0 && idx < WEEKS) out[idx] += r.amount
    }
    return out as number[]
  }
  const salesW = bucket(invRows)
  const cashW = bucket(payRows)
  const sum = (rows: { day: string; amount: number }[], a: Date, b: Date) =>
    rows.filter((r) => r.day >= iso(a) && r.day <= iso(b)).reduce((s, r) => s + r.amount, 0)
  const salesMtd = Number(d.sales_month ?? 0)
  const cashMtd = Number(d.cash_month ?? 0)
  const salesDelta = pct(salesMtd, sum(invRows, prevMonthStart, prevSameDay))
  const cashDelta = pct(cashMtd, sum(payRows, prevMonthStart, prevSameDay))

  const receivables = Number(d.receivables ?? 0)
  const overdue = Number(d.receivables_overdue ?? 0)
  const overdueShare = receivables ? Math.round((overdue / receivables) * 100) : 0

  const ageTotals = AGEING.map((a) => ({
    ...a, value: (ageing.data ?? []).reduce((s, r) => s + Number((r as Record<string, unknown>)[a.key] ?? 0), 0),
  }))
  const ageSum = ageTotals.reduce((s, a) => s + a.value, 0)

  const maxW = Math.max(...salesW, ...cashW, 1)
  const step = Math.pow(10, Math.floor(Math.log10(maxW)))
  const niceMax = Math.ceil(maxW / step) * step
  const totalSales12 = salesW.reduce((a, b) => a + b, 0)
  const totalCash12 = cashW.reduce((a, b) => a + b, 0)

  const topProducts = Object.values(
    (top.data ?? []).reduce<Record<string, { name: string; qty: number; value: number }>>((acc, r) => {
      const k = String(r.description)
      acc[k] ??= { name: k, qty: 0, value: 0 }
      acc[k].qty += Number(r.qty); acc[k].value += Number(r.line_total)
      return acc
    }, {})
  ).sort((a, b) => b.value - a.value).slice(0, 5)
  const topMax = Math.max(...topProducts.map((p) => p.value), 1)

  const pos = d.open_pos ?? {}
  const pipeline = [
    { key: 'draft', label: 'Draft' }, { key: 'submitted', label: 'With supplier' },
    { key: 'accepted', label: 'Accepted' }, { key: 'in_production', label: 'In production' }, { key: 'ready', label: 'Ready' },
    { key: 'received', label: 'Received' },
  ].map((s) => ({ ...s, n: Number(pos[s.key] ?? 0) }))

  // ---- new computations
  // Product margins
  const marginProducts = ((productMargins ?? []) as Array<{ id: string; name: string; sku: string; cost_price: number; sell_price: number }>)
    .map((p) => ({ ...p, margin: Number(p.sell_price) > 0 ? ((Number(p.sell_price) - Number(p.cost_price)) / Number(p.sell_price)) * 100 : 0 }))
    .sort((a, b) => b.margin - a.margin).slice(0, 5)

  // Ratings averages
  const allRatings = (ratingsData ?? []) as Array<{ product_rating: number | null; delivery_rating: number | null }>
  const prodRatings = allRatings.filter((r) => r.product_rating != null)
  const avgProductRating = prodRatings.length ? (prodRatings.reduce((s, r) => s + Number(r.product_rating), 0) / prodRatings.length).toFixed(1) : 'N/A'
  const delRatings = allRatings.filter((r) => r.delivery_rating != null)
  const avgDeliveryRating = delRatings.length ? (delRatings.reduce((s, r) => s + Number(r.delivery_rating), 0) / delRatings.length).toFixed(1) : 'N/A'

  // Subscriptions
  const activeSubs = ((activeSubsData ?? []) as unknown as Array<{ id: string; qty: number; products: { sell_price: number } | { sell_price: number }[] | null }>)
    .map(s => ({ ...s, products: Array.isArray(s.products) ? s.products[0] ?? null : s.products }))
  const subCount = activeSubs.length
  const mrr = activeSubs.reduce((s, sub) => s + Number(sub.qty ?? 1) * Number(sub.products?.sell_price ?? 0), 0)

  // Expenses
  const totalExpenses = ((expensesMonth ?? []) as Array<{ amount: number }>).reduce((s, e) => s + Number(e.amount), 0)
  const totalSupplierPaid = ((supplierPaymentsMonth ?? []) as Array<{ amount: number }>).reduce((s, p) => s + Number(p.amount), 0)

  const grossProfit = salesMtd - totalSupplierPaid
  const grossMarginPct = salesMtd > 0 ? Math.round((grossProfit / salesMtd) * 100) : 0
  const cashFlow = cashMtd - totalExpenses - totalSupplierPaid

  // Source breakdown
  const sourceMap: Record<string, number> = {}
  for (const r of (customerSources ?? []) as Array<{ source: string }>) {
    const s = r.source || 'Unknown'
    sourceMap[s] = (sourceMap[s] ?? 0) + 1
  }
  const topSources = Object.entries(sourceMap).sort((a, b) => b[1] - a[1]).slice(0, 5)

  // Expiring batches
  const expiringBatches = ((expiringBatchesData ?? []) as unknown as Array<{ id: string; batch_no: string; expiry_date: string; qty_remaining: number; products: { name: string } | { name: string }[] | null }>)
    .map(b => ({ ...b, products: Array.isArray(b.products) ? b.products[0] ?? null : b.products }))

  // Appointments
  type UpcomingAppt = { id: string; appointment_no: string; scheduled_at: string; mode: string; practitioner: string; status: string; customers: { full_name: string; customer_no: string } | { full_name: string; customer_no: string }[] | null }
  const upcomingAppts = ((upcomingApptsData ?? []) as UpcomingAppt[]).map((a) => ({
    ...a,
    customers: Array.isArray(a.customers) ? a.customers[0] ?? null : a.customers,
  }))
  type CustWithAppts = { id: string; full_name: string; customer_no: string; phone: string; created_at: string; appointments: { id: string }[] | null }
  const needsAppt = ((custWithApptsData ?? []) as CustWithAppts[])
    .filter((c) => !c.appointments || c.appointments.length === 0)
    .slice(0, 6)

  // Alerts
  const alerts = [
    { icon: FileWarning, count: overdue14d, label: 'invoices overdue 14+ days', href: '/invoices?status=overdue' },
    { icon: ClipboardCheck, count: stalePOs, label: 'POs waiting 2+ days', href: '/purchase-orders' },
    { icon: Boxes, count: Number(d.low_stock_count ?? 0), label: 'low stock items', href: '/inventory' },
    { icon: MessageSquareWarning, count: openComplaints1d, label: 'complaints 1+ day old', href: '/complaints' },
    { icon: Smartphone, count: unmatched3d, label: 'unmatched payments 3+ days', href: '/payments?tab=unmatched' },
    { icon: ShieldAlert, count: adverseEventsOpen, label: 'open adverse events', href: '/health' },
  ].filter((a) => a.count > 0)

  const firstName = profile.full_name.split(' ')[0] || 'there'
  const dateLine = new Intl.DateTimeFormat('en-KE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' }).format(new Date())

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4 animate-rise">
        <div>
          <p className="text-sm text-muted-foreground">{dateLine}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-[1.9rem]">{greeting()}, {firstName}</h1>
        </div>
        {canWrite && (
          <div className="flex w-full gap-2 sm:w-auto">
            <ProcessPaymentButton variant="outline" isAdmin={profile.role === 'admin'} className="h-10 flex-1 rounded-xl bg-background px-4 sm:flex-none" />
            <Link href="/sales-orders/new" className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-sidebar px-4 text-sm font-medium text-white transition-colors hover:bg-sidebar/90 sm:flex-none">
              <Plus className="size-4" /> New sale
            </Link>
          </div>
        )}
      </div>

      {/* Alerts strip */}
      {alerts.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-red-600">
            <AlertTriangle className="size-3.5" /> Action needed:
          </span>
          {alerts.map((a) => <AlertPill key={a.label} icon={a.icon} count={a.count} label={a.label} href={a.href} />)}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Sales this month" value={whole(salesMtd)} href="/reports?tab=sales" className="animate-rise">
          <div className="mt-2 flex items-center gap-2"><Delta value={salesDelta} /><span className="text-xs text-muted-foreground">vs same days last month</span></div>
          <div className="mt-3"><Sparkline values={salesW} tone="green" /></div>
        </Kpi>
        <Kpi label="Collected this month" value={whole(cashMtd)} href="/reports?tab=collections" className="animate-rise [animation-delay:60ms]">
          <div className="mt-2 flex items-center gap-2"><Delta value={cashDelta} /><span className="text-xs text-muted-foreground">vs same days last month</span></div>
          <div className="mt-3"><Sparkline values={cashW} tone="dark" /></div>
        </Kpi>
        <Kpi label="Customers owe you" value={whole(receivables)} href="/reports?tab=receivables" className="animate-rise [animation-delay:120ms]">
          <p className="mt-2 text-xs text-muted-foreground">
            <span className={cn('font-semibold', overdue > 0 ? 'text-red-600' : 'text-foreground')}>{whole(overdue)}</span> is overdue
          </p>
          <div className="mt-auto pt-5">
            <div className="flex h-2 overflow-hidden rounded-full bg-muted">
              <div className="bg-red-500" style={{ width: `${overdueShare}%` }} />
              <div className="bg-[#94D769]" style={{ width: `${100 - overdueShare}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{overdueShare}% overdue · {100 - overdueShare}% not yet due</p>
          </div>
        </Kpi>
        <Kpi label="You owe suppliers" value={whole(Number(d.owed_to_suppliers ?? 0))} href="/reports?tab=payables" className="animate-rise [animation-delay:180ms]">
          <p className="mt-2 text-xs text-muted-foreground">
            {(siToApprove.count ?? 0) > 0 ? `${siToApprove.count} supplier invoice${siToApprove.count === 1 ? '' : 's'} waiting for approval` : 'No supplier invoices waiting'}
          </p>
          <div className="mt-auto flex items-center gap-2 pt-5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-sidebar" /> {Object.values(pos).reduce((a, b) => a + Number(b), 0)} open purchase orders
          </div>
        </Kpi>
      </div>

      {/* Chart + ageing */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={cn(card, 'lg:col-span-2')}>
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
            <div>
              <h2 className="text-base font-semibold">Sales and collections</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Weekly, last {WEEKS} weeks</p>
            </div>
            <div className="flex gap-5 text-xs">
              <div><p className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2.5 rounded-sm bg-[#94D769]" />Invoiced</p><p className="mt-0.5 font-semibold tabular-nums">{whole(totalSales12)}</p></div>
              <div><p className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2.5 rounded-sm bg-sidebar" />Collected</p><p className="mt-0.5 font-semibold tabular-nums">{whole(totalCash12)}</p></div>
            </div>
          </div>
          <div className="px-5 pb-5 pt-6">
            <div className="relative h-56 md:h-64">
              {[1, 0.5, 0].map((f) => (
                <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${f * 100}%`, transform: 'translateY(50%)' }}>
                  <span className="w-9 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">{kesCompact.format(niceMax * f)}</span>
                  <span className={cn('h-px flex-1', f === 0 ? 'bg-border' : 'border-t border-dashed border-border')} />
                </div>
              ))}
              <div className="absolute inset-y-0 left-11 right-0 flex items-end gap-1 sm:gap-2">
                {weeks.map((w, i) => (
                  <div key={i} className="group relative flex h-full flex-1 items-end justify-center gap-[2px] sm:gap-1">
                    <div className="w-full max-w-4 rounded-t-[4px] bg-[#94D769] transition-opacity group-hover:opacity-80" style={{ height: `${(salesW[i] / niceMax) * 100}%` }} />
                    <div className="w-full max-w-4 rounded-t-[4px] bg-sidebar transition-opacity group-hover:opacity-80" style={{ height: `${(cashW[i] / niceMax) * 100}%` }} />
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-sidebar px-3 py-2 text-xs text-white shadow-lg group-hover:block">
                      <p className="font-medium">Week of {short.format(w)}</p>
                      <p className="mt-1 text-white/70">Invoiced <span className="font-semibold text-white">{whole(salesW[i])}</span></p>
                      <p className="text-white/70">Collected <span className="font-semibold text-white">{whole(cashW[i])}</span></p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="ml-11 mt-2 flex gap-1 sm:gap-2">
              {weeks.map((w, i) => (
                <span key={i} className={cn('flex-1 text-center text-[10px] text-muted-foreground', i % 2 === 1 && 'invisible sm:visible')}>
                  {short.format(w)}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className={cn(card, 'flex flex-col')}>
          <CardHead title="Who owes what" sub="Unpaid customer invoices by age" href="/reports?tab=receivables" linkLabel="Ageing report" />
          <div className="flex flex-1 flex-col px-5 pb-5 pt-5">
            <p className="font-heading text-3xl font-semibold tracking-tight tabular-nums">{whole(ageSum)}</p>
            <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted">
              {ageTotals.filter((a) => a.value > 0).map((a) => (
                <div key={a.key} style={{ width: `${(a.value / (ageSum || 1)) * 100}%`, background: a.color }} title={`${a.label}: ${whole(a.value)}`} />
              ))}
            </div>
            <ul className="mt-5 space-y-3">
              {ageTotals.map((a) => (
                <li key={a.key} className="flex items-center gap-3 text-sm">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: a.color }} />
                  <span className="flex-1 text-muted-foreground">{a.label}</span>
                  <span className="font-medium tabular-nums">{whole(a.value)}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{ageSum ? Math.round((a.value / ageSum) * 100) : 0}%</span>
                </li>
              ))}
            </ul>
            <Link href="/invoices?status=overdue" className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-red-600 hover:underline">
              Follow up {overdueCount.count ?? 0} overdue invoice{overdueCount.count === 1 ? '' : 's'} <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </div>

      {/* Attention + recent invoices */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={card}>
          <CardHead title="Needs attention" sub="Things waiting on someone" />
          <ul className="p-3">
            <AttentionItem icon={FileWarning} tone="red" count={overdueCount.count ?? 0} label="Overdue customer invoices" href="/invoices?status=overdue" />
            <AttentionItem icon={Smartphone} tone="amber" count={Number(d.unmatched_payments ?? 0)} label="M-Pesa payments to match" href="/payments?tab=unmatched" />
            <AttentionItem icon={Boxes} tone="red" count={Number(d.low_stock_count ?? 0)} label="Products low on stock" href="/inventory" />
            <AttentionItem icon={ClipboardCheck} tone="blue" count={siToApprove.count ?? 0} label="Supplier invoices to approve" href="/supplier-invoices?tab=approve" />
            <AttentionItem icon={PackageCheck} tone="green" count={Number(pos.ready ?? 0)} label="Orders ready at the supplier" href="/purchase-orders" />
          </ul>
        </section>

        <section className={cn(card, 'lg:col-span-2')}>
          <CardHead title="Latest invoices" href="/invoices" />
          <ul className="divide-y px-5 pb-2 pt-3">
            {(recentInv.data ?? []).map((r) => (
              <li key={r.id}>
                <Link href={`/invoices/${r.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {String(r.customer_name).split(/\s+/).slice(0, 2).map((s: string) => s[0]).join('').toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.customer_name}</p>
                    <p className="text-xs text-muted-foreground">{r.invoice_no} · {short.format(new Date(r.invoice_date + 'T00:00:00Z'))}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{money(r.total)}</p>
                    <StatusBadge status={r.status} className="mt-1" />
                  </div>
                </Link>
              </li>
            ))}
            {(recentInv.data ?? []).length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">No invoices yet.</li>}
          </ul>
        </section>
      </div>

      {/* Payments, products, purchasing */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={card}>
          <CardHead title="Latest payments" href="/payments" />
          <ul className="divide-y px-5 pb-2 pt-3">
            {(recentPay.data ?? []).map((p) => {
              const cust = (p.customers as unknown as { full_name: string } | null)?.full_name
              return (
                <li key={p.id}>
                  <Link href={`/payments/${p.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#E8F6DF] text-[#3F7A22]">
                      <Smartphone className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{cust ?? p.payer_name ?? 'Unknown payer'}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.mpesa_trans_id ?? p.reference} · {short.format(new Date(eatDate(p.received_at) + 'T00:00:00Z'))}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-[#2F6B17]">+{money(p.amount)}</p>
                      {p.match_status !== 'matched' && <StatusBadge status={p.match_status} className="mt-1" />}
                    </div>
                  </Link>
                </li>
              )
            })}
            {(recentPay.data ?? []).length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">No payments yet.</li>}
          </ul>
        </section>

        <section className={card}>
          <CardHead title="Best sellers this month" href="/reports?tab=sales" />
          <ul className="space-y-4 px-5 pb-5 pt-5">
            {topProducts.map((p, i) => (
              <li key={p.name}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate"><span className="mr-2 text-xs tabular-nums text-muted-foreground">{i + 1}</span>{p.name}</span>
                  <span className="shrink-0 font-medium tabular-nums">{whole(p.value)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-[#94D769]" style={{ width: `${(p.value / topMax) * 100}%` }} />
                  </div>
                  <span className="w-14 text-right text-[11px] tabular-nums text-muted-foreground">{p.qty} sold</span>
                </div>
              </li>
            ))}
            {topProducts.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No sales this month yet.</li>}
          </ul>
        </section>

        <section className={cn(card, 'flex flex-col')}>
          <CardHead title="Purchasing" sub="Open purchase orders by stage" href="/purchase-orders" />
          <ul className="grid grid-cols-2 gap-2 px-5 pt-4">
            {pipeline.map((s) => (
              <li key={s.key} className={cn('rounded-xl px-3 py-2.5', s.n ? 'bg-background neu-raised-sm' : 'bg-background neu-inset')}>
                <p className={cn('font-heading text-xl font-semibold tabular-nums', !s.n && 'text-muted-foreground')}>{s.n}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </li>
            ))}
          </ul>
          <div className="mt-auto px-5 pb-5 pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Running low</p>
            <ul className="mt-2 space-y-1.5">
              {(low.data ?? []).map((s) => (
                <li key={s.product_id} className="flex items-center justify-between text-sm">
                  <span className="truncate">{s.name}</span>
                  <span className="shrink-0 font-medium tabular-nums text-red-600">{Number(s.available)} left</span>
                </li>
              ))}
              {(low.data ?? []).length === 0 && <li className="text-sm text-muted-foreground">Stock levels look healthy.</li>}
            </ul>
          </div>
        </section>
      </div>

      {/* ======== NEW PANELS: Customers, Financials, Fulfilment ======== */}

      {/* Customers + Financials */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <CardHead title="Customers" sub="Account and engagement overview" href="/customers" />
          <div className="grid grid-cols-2 gap-3 px-5 pt-4 sm:grid-cols-4">
            <MiniStat label="Total accounts" value={num(totalCustomers)} />
            <MiniStat label="New this month" value={num(newCustomersMonth)} />
            <MiniStat label="Active (90 days)" value={num(activeCustomers)} />
            <MiniStat label="Repeat rate" value={`${repeatRate}%`} sub={`${repeatCustomers} of ${payingCustomers} paying`} />
          </div>
          {topSources.length > 0 && (
            <div className="px-5 pb-5 pt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">How new customers heard about us</p>
              <ul className="mt-3 space-y-2">
                {topSources.map(([source, count]) => (
                  <li key={source} className="flex items-center gap-3 text-sm">
                    <span className="flex-1 truncate capitalize">{source.replace(/_/g, ' ')}</span>
                    <span className="shrink-0 font-medium tabular-nums">{count}</span>
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-[#94D769]" style={{ width: `${(count / (topSources[0]?.[1] || 1)) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className={card}>
          <CardHead title="Financials" sub="Profit, expenses and cash flow this month" href="/reports" />
          <div className="grid grid-cols-2 gap-3 px-5 pt-4 sm:grid-cols-3">
            <MiniStat label="Gross profit" value={whole(grossProfit)} sub={`${grossMarginPct}% margin`} />
            <MiniStat label="Expenses" value={whole(totalExpenses)} />
            <MiniStat label="Cash flow" value={whole(cashFlow)} sub={cashFlow >= 0 ? 'Positive' : 'Negative'} />
          </div>
          <div className="px-5 pb-5 pt-4">
            <div className="rounded-xl border bg-muted/30 p-4">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Sales revenue</span>
                <span className="font-medium tabular-nums">{whole(salesMtd)}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Supplier costs</span>
                <span className="font-medium tabular-nums text-red-600">-{whole(totalSupplierPaid)}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Operating expenses</span>
                <span className="font-medium tabular-nums text-red-600">-{whole(totalExpenses)}</span>
              </div>
              <div className="mt-2 border-t pt-2">
                <div className="flex items-baseline justify-between text-sm font-semibold">
                  <span>Net position</span>
                  <span className={cn('tabular-nums', cashFlow >= 0 ? 'text-[#2F6B17]' : 'text-red-600')}>{whole(cashFlow)}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Products & Stock + Fulfilment */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <CardHead title="Products and stock" sub="Margins, expiry and subscriptions" href="/products" />
          <div className="px-5 pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Top margins by product</p>
            {marginProducts.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {marginProducts.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 text-sm">
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="w-20 text-right text-xs tabular-nums text-muted-foreground">{whole(Number(p.sell_price))}</span>
                    <span className={cn('w-12 text-right font-semibold tabular-nums', p.margin >= 50 ? 'text-[#2F6B17]' : p.margin >= 25 ? 'text-amber-600' : 'text-red-600')}>
                      {Math.round(p.margin)}%
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No products with pricing data.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 px-5 pt-4">
            <MiniStat label="Active subscriptions" value={num(subCount)} sub={subCount > 0 ? `${whole(mrr)}/month` : ''} />
            <MiniStat label="Batches expiring" value={num(expiringBatches.length)} sub="Within 60 days" />
          </div>
          {expiringBatches.length > 0 && (
            <div className="px-5 pb-5 pt-3">
              <ul className="space-y-1.5">
                {expiringBatches.map((b) => (
                  <li key={b.id} className="flex items-center justify-between text-xs">
                    <span className="truncate text-muted-foreground">{b.products?.name} ({b.batch_no})</span>
                    <span className="shrink-0 font-medium text-amber-600">{short.format(new Date(b.expiry_date + 'T00:00:00Z'))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {expiringBatches.length === 0 && <div className="pb-5" />}
        </section>

        <section className={card}>
          <CardHead title="Fulfilment and service" sub="Delivery, complaints and ratings" href="/complaints" />
          <div className="grid grid-cols-2 gap-3 px-5 pt-4 sm:grid-cols-4">
            <MiniStat label="Complaints" value={num(complaintsMonth)} sub="This month" />
            <MiniStat label="Product rating" value={String(avgProductRating)} sub={prodRatings.length > 0 ? `${prodRatings.length} ratings` : ''} />
            <MiniStat label="Delivery rating" value={String(avgDeliveryRating)} sub={delRatings.length > 0 ? `${delRatings.length} ratings` : ''} />
            <MiniStat label="Intro conversions" value={`${introConversionRate}%`} sub={introTotal > 0 ? `${introConverted} of ${introTotal} this quarter` : 'No intros yet'} />
          </div>
          <div className="px-5 pb-5 pt-4">
            {(avgProductRating !== 'N/A' || avgDeliveryRating !== 'N/A') && (
              <div className="space-y-3">
                {avgProductRating !== 'N/A' && (
                  <div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Product quality</span>
                      <span className="flex items-center gap-1 font-semibold">
                        <Star className="size-3.5 fill-amber-400 text-amber-400" /> {avgProductRating}/5
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${(Number(avgProductRating) / 5) * 100}%` }} />
                    </div>
                  </div>
                )}
                {avgDeliveryRating !== 'N/A' && (
                  <div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Delivery service</span>
                      <span className="flex items-center gap-1 font-semibold">
                        <Star className="size-3.5 fill-amber-400 text-amber-400" /> {avgDeliveryRating}/5
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${(Number(avgDeliveryRating) / 5) * 100}%` }} />
                    </div>
                  </div>
                )}
              </div>
            )}
            {avgProductRating === 'N/A' && avgDeliveryRating === 'N/A' && (
              <p className="py-6 text-center text-sm text-muted-foreground">No ratings yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Appointments tracking */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <CardHead title="Upcoming appointments" sub="Booked and confirmed" href="/appointments" />
          {upcomingAppts.length > 0 ? (
            <ul className="divide-y px-5 pb-2 pt-3">
              {upcomingAppts.map((a) => {
                const c = a.customers
                const apptDate = new Date(a.scheduled_at)
                const isToday = iso(apptDate) === iso(today)
                return (
                  <li key={a.id}>
                    <Link href={`/appointments/${a.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60">
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', isToday ? 'bg-[#E8F6DF] text-[#3F7A22]' : 'bg-muted text-muted-foreground')}>
                        <CalendarCheck2 className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c?.full_name ?? 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">
                          {isToday ? 'Today' : short.format(apptDate)} · {APPT_MODES[a.mode] ?? a.mode} · {a.practitioner}
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-5 pb-5 pt-4 text-sm text-muted-foreground">No upcoming appointments.</p>
          )}
        </section>

        <section className={card}>
          <CardHead title="Customers needing first appointment" sub="Onboarded but no booking yet" href="/appointments/new" linkLabel="Book" />
          {needsAppt.length > 0 ? (
            <ul className="divide-y px-5 pb-2 pt-3">
              {needsAppt.map((c) => (
                <li key={c.id}>
                  <Link href={`/appointments/new?customer=${c.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-600">
                      <UserPlus className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c.full_name}</p>
                      <p className="text-xs text-muted-foreground">{c.customer_no} · Joined {short.format(new Date(c.created_at))}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Needs booking</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 pt-4 text-sm text-muted-foreground">All customers have appointments scheduled.</p>
          )}
        </section>
      </div>

      {/* ======== Role-specific tasks ======== */}
      {profile.role !== 'viewer' && (
        <section className={card}>
          <CardHead title="Your tasks today" sub={profile.role === 'admin' ? 'Admin duties' : 'Terebra Lead duties'} />
          <ul className="p-3">
            {profile.role === 'lead' || profile.role === 'admin' ? (
              <>
                <AttentionItem icon={Phone} tone="red" count={patientsToCall} label="Patients waiting for a call" href="/patient-conditions" />
                <AttentionItem icon={Smartphone} tone="amber" count={Number(d.unmatched_payments ?? 0)} label="Payments to match" href="/payments?tab=unmatched" />
                <AttentionItem icon={PackageCheck} tone="blue" count={Number(pos.ready ?? 0)} label="Goods to receive from supplier" href="/purchase-orders" />
                <AttentionItem icon={ClipboardCheck} tone="blue" count={siToApprove.count ?? 0} label="Supplier invoices to approve" href="/supplier-invoices?tab=approve" />
                <AttentionItem icon={TrendingUp} tone="green" count={deliveriesToMake} label="Orders to deliver" href="/sales-orders" />
                <AttentionItem icon={FileWarning} tone="red" count={overdue14d} label="Customers to follow up (14+ days overdue)" href="/invoices?status=overdue" />
                <AttentionItem icon={Calendar} tone="amber" count={todayAppts} label="Today's appointments" href="/appointments" />
                <AttentionItem icon={MessageSquareWarning} tone="red" count={frNoReply} label="Formulation requests waiting 3+ days" href="/formulation-requests" />
                <AttentionItem icon={MessageSquareWarning} tone="red" count={openComplaints1d} label="Open complaints over 1 day" href="/complaints" />
              </>
            ) : null}
            {profile.role === 'admin' && (
              <>
                <AttentionItem icon={Smartphone} tone="amber" count={unmatched3d} label="Unmatched payments older than 3 days" href="/payments?tab=unmatched" />
                <AttentionItem icon={CreditCard} tone="blue" count={0} label="Void or credit note requests" href="/credit-notes" />
                <AttentionItem icon={DollarSign} tone="blue" count={0} label="Stock adjustment requests" href="/inventory" />
              </>
            )}
          </ul>
        </section>
      )}

      {/* Viewer summary */}
      {profile.role === 'viewer' && (
        <section className={card}>
          <CardHead title="Board summary" sub="Five numbers that matter" />
          <div className="grid grid-cols-2 gap-3 px-5 pb-5 pt-4 sm:grid-cols-5">
            <MiniStat label="Sales this month" value={whole(salesMtd)} />
            <MiniStat label="Cash collected" value={whole(cashMtd)} />
            <MiniStat label="Overdue receivables" value={whole(overdue)} />
            <MiniStat label="Stock value" value={whole(0)} sub="See inventory" />
            <MiniStat label="Owed to Githae" value={whole(Number(d.owed_to_suppliers ?? 0))} />
          </div>
        </section>
      )}
    </div>
  )
}
