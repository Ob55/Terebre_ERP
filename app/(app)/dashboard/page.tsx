import Link from 'next/link'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, ClipboardCheck, FileWarning, PackageCheck, Plus, Smartphone, Wallet,
  type LucideIcon,
} from 'lucide-react'
import { requireRole } from '@/lib/auth'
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

const WEEKS = 12
const DAY = 86_400_000
const kesCompact = new Intl.NumberFormat('en-KE', { notation: 'compact', maximumFractionDigits: 1 })
const whole = (n: number) => 'Ksh ' + Math.round(n).toLocaleString('en-KE')
const short = new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Today's date in Nairobi as a UTC-midnight Date, so date arithmetic stays in whole days. */
function todayEat() {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  return new Date(iso + 'T00:00:00Z')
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

// ------------------------------------------------------------------------------------------------ pieces
const card = 'rounded-2xl border border-black/[0.06] bg-card shadow-[0_1px_2px_rgba(17,23,20,0.04)]'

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

const AGEING = [
  { key: 'not_due', label: 'Not yet due', color: '#94D769' },
  { key: 'd1_7', label: '1–7 days late', color: '#F2C14E' },
  { key: 'd8_30', label: '8–30 days late', color: '#EE8B3A' },
  { key: 'd30_plus', label: 'Over 30 days late', color: '#DC2626' },
] as const

// ------------------------------------------------------------------------------------------------ page
export default async function DashboardPage() {
  const profile = await requireRole('admin', 'lead', 'viewer')
  const canWrite = profile.role !== 'viewer'
  const supabase = await createClient()

  const today = todayEat()
  const dow = (today.getUTCDay() + 6) % 7 // Monday = 0
  const weekStart = new Date(today.getTime() - dow * DAY)
  const since = new Date(weekStart.getTime() - (WEEKS - 1) * 7 * DAY)
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
  const prevMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1))
  const prevSameDay = new Date(Math.min(
    prevMonthStart.getTime() + (today.getUTCDate() - 1) * DAY,
    monthStart.getTime() - DAY,
  ))
  const from = since < prevMonthStart ? since : prevMonthStart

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

  const d = (dash.data ?? {}) as Dash
  const invRows = (inv.data ?? []).map((r) => ({ day: r.invoice_date as string, amount: Number(r.total) }))
  const payRows = (pay.data ?? []).map((r) => ({ day: eatDate(r.received_at as string), amount: Number(r.amount) }))

  // Weekly series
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
            <Link href="/payments/new" className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border bg-white px-4 text-sm font-medium transition-colors hover:bg-muted sm:flex-none">
              <Wallet className="size-4" /> Process payment
            </Link>
            <Link href="/sales-orders/new" className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-sidebar px-4 text-sm font-medium text-white transition-colors hover:bg-sidebar/90 sm:flex-none">
              <Plus className="size-4" /> New sale
            </Link>
          </div>
        )}
      </div>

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
              <li key={s.key} className={cn('rounded-xl border px-3 py-2.5', s.n ? 'bg-white' : 'bg-muted/40')}>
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
    </div>
  )
}
