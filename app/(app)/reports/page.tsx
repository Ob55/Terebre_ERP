import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { statementRange } from '@/lib/pdf/response'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const TABS = [
  ['receivables', 'Receivables ageing'], ['payables', 'Payables ageing'], ['sales', 'Sales by product'], ['collections', 'Collections'],
  ['expenses', 'Expenses'], ['pl', 'P&L'], ['stock', 'Stock valuation'], ['delivery', 'Delivery'],
] as const
type Tab = (typeof TABS)[number][0]

export default async function ReportsPage(props: PageProps<'/reports'>) {
  await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab: Tab = (TABS.find(([k]) => k === sp.tab)?.[0]) ?? 'receivables'
  const { from, to } = statementRange(typeof sp.from === 'string' ? sp.from : null, typeof sp.to === 'string' ? sp.to : null)
  const supabase = await createClient()
  let body: React.ReactNode = null

  if (tab === 'receivables') {
    const { data } = await supabase.from('v_receivables_ageing').select('*').order('total', { ascending: false })
    const rows: Row[] = (data ?? []).map((r) => ({ id: r.customer_id, _href: `/customers/${r.customer_id}`, no: r.customer_no, name: r.customer_name,
      not_due: Number(r.not_due ?? 0), d1_7: Number(r.d1_7 ?? 0), d8_30: Number(r.d8_30 ?? 0), d30: Number(r.d30_plus ?? 0), total: Number(r.total ?? 0) }))
    body = <><Totals rows={rows} keys={[['not_due', 'Not due'], ['d1_7', '1–7 days'], ['d8_30', '8–30 days'], ['d30', '30+ days'], ['total', 'Total owed to us']]} />
      <DataTable filename="receivables-ageing" searchPlaceholder="Search customer" rows={rows} empty="Nobody owes anything." columns={[
        { key: 'no', header: 'No.' }, { key: 'name', header: 'Customer' }, { key: 'not_due', header: 'Not due', kind: 'money' }, { key: 'd1_7', header: '1–7 days', kind: 'money' },
        { key: 'd8_30', header: '8–30 days', kind: 'money' }, { key: 'd30', header: '30+ days', kind: 'money' }, { key: 'total', header: 'Total', kind: 'money' },
      ]} /></>
  } else if (tab === 'payables') {
    const { data } = await supabase.from('v_payables_ageing').select('*').order('total', { ascending: false })
    const rows: Row[] = (data ?? []).map((r) => ({ id: r.supplier_id, _href: `/suppliers/${r.supplier_id}`, name: r.supplier_name,
      not_due: Number(r.not_due ?? 0), d0_30: Number(r.d0_30 ?? 0), d31_60: Number(r.d31_60 ?? 0), d60: Number(r.d60_plus ?? 0), total: Number(r.total ?? 0) }))
    body = <><Totals rows={rows} keys={[['not_due', 'Not due'], ['d0_30', '1–30 days'], ['d31_60', '31–60 days'], ['d60', '60+ days'], ['total', 'Total we owe']]} />
      <DataTable filename="payables-ageing" searchPlaceholder="Search supplier" rows={rows} empty="Nothing owed to suppliers." columns={[
        { key: 'name', header: 'Supplier' }, { key: 'not_due', header: 'Not due', kind: 'money' }, { key: 'd0_30', header: '1–30 days', kind: 'money' },
        { key: 'd31_60', header: '31–60 days', kind: 'money' }, { key: 'd60', header: '60+ days', kind: 'money' }, { key: 'total', header: 'Total', kind: 'money' },
      ]} /><p className="mt-2 text-xs text-muted-foreground">Disputed invoices are left out until resolved.</p></>
  } else if (tab === 'sales') {
    const { data } = await supabase.from('invoice_lines')
      .select('description, qty, line_total, product_id, custom_mix_id, invoices!inner(invoice_date, status)')
      .gte('invoices.invoice_date', from).lte('invoices.invoice_date', to).neq('invoices.status', 'void').limit(20000)
    const agg = new Map<string, { item: string; kind: string; qty: number; value: number; lines: number }>()
    for (const l of data ?? []) {
      const key = l.product_id ?? l.custom_mix_id ?? l.description
      const a = agg.get(key) ?? { item: l.description, kind: l.product_id ? 'catalogue' : 'custom mix', qty: 0, value: 0, lines: 0 }
      a.qty += Number(l.qty); a.value += Number(l.line_total); a.lines += 1
      agg.set(key, a)
    }
    const rows: Row[] = [...agg.entries()].sort((a, b) => b[1].value - a[1].value).map(([k, a]) => ({ id: k, ...a }))
    body = <><RangeForm tab={tab} from={from} to={to} />
      <Totals rows={rows} keys={[['qty', 'Units sold'], ['value', 'Sales value (before order discounts)']]} />
      <DataTable filename={`sales-by-product-${from}-${to}`} searchPlaceholder="Search item" rows={rows} empty="No sales in this period." columns={[
        { key: 'item', header: 'Item' }, { key: 'kind', header: 'Type' }, { key: 'lines', header: 'Order lines', kind: 'number' },
        { key: 'qty', header: 'Units', kind: 'number' }, { key: 'value', header: 'Value', kind: 'money' },
      ]} /></>;
  } else if (tab === 'collections') {
    const { data } = await supabase.from('payments').select('received_at, amount, source, method, match_status').neq('match_status', 'void')
      .gte('received_at', `${from}T00:00:00+03:00`).lte('received_at', `${to}T23:59:59+03:00`).limit(20000)
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' })
    const agg = new Map<string, { date: string; auto: number; manual: number; unmatched: number; count: number; total: number }>()
    for (const p of data ?? []) {
      const d = day.format(new Date(p.received_at))
      const a = agg.get(d) ?? { date: d, auto: 0, manual: 0, unmatched: 0, count: 0, total: 0 }
      const amt = Number(p.amount)
      if (p.source === 'mpesa') a.auto += amt; else a.manual += amt
      if (p.match_status === 'unmatched') a.unmatched += amt
      a.count += 1; a.total += amt
      agg.set(d, a)
    }
    const rows: Row[] = [...agg.values()].sort((a, b) => b.date.localeCompare(a.date)).map((a) => ({ id: a.date, ...a }))
    body = <><RangeForm tab={tab} from={from} to={to} />
      <Totals rows={rows} keys={[['auto', 'M-Pesa (automatic)'], ['manual', 'Recorded by staff'], ['unmatched', 'Still unmatched'], ['total', 'Total collected']]} />
      <DataTable filename={`collections-${from}-${to}`} rows={rows} empty="No payments in this period." columns={[
        { key: 'date', header: 'Day', kind: 'date' }, { key: 'count', header: 'Payments', kind: 'number' }, { key: 'auto', header: 'M-Pesa auto', kind: 'money' },
        { key: 'manual', header: 'Manual', kind: 'money' }, { key: 'unmatched', header: 'Unmatched', kind: 'money' }, { key: 'total', header: 'Total', kind: 'money' },
      ]} /></>
  } else if (tab === 'expenses') {
    const { data } = await supabase.from('expenses')
      .select('amount, expense_date, description, status, expense_categories(name, group)')
      .gte('expense_date', from).lte('expense_date', to).in('status', ['approved', 'paid']).limit(20000)
    const agg = new Map<string, { category: string; group: string; count: number; total: number }>()
    for (const e of data ?? []) {
      const cat = (e.expense_categories as unknown as { name: string; group: string } | null)
      const key = cat?.name ?? 'Uncategorised'
      const a = agg.get(key) ?? { category: key, group: cat?.group ?? 'Other', count: 0, total: 0 }
      a.count += 1; a.total += Number(e.amount); agg.set(key, a)
    }
    const rows: Row[] = [...agg.values()].sort((a, b) => b.total - a.total).map((a) => ({ id: a.category, ...a }))
    body = <><RangeForm tab={tab} from={from} to={to} />
      <Totals rows={rows} keys={[['count', 'Expense items'], ['total', 'Total spent']]} />
      <DataTable filename={`expenses-${from}-${to}`} searchPlaceholder="Search category" rows={rows} empty="No expenses in this period." columns={[
        { key: 'category', header: 'Category' }, { key: 'group', header: 'Group' }, { key: 'count', header: 'Items', kind: 'number' },
        { key: 'total', header: 'Total', kind: 'money' },
      ]} /></>
  } else if (tab === 'pl') {
    const monthStart = from; const monthEnd = to
    const [{ data: invLines }, { data: exps }, { data: cogsData }] = await Promise.all([
      supabase.from('invoice_lines').select('line_total, invoices!inner(invoice_date, status)')
        .gte('invoices.invoice_date', monthStart).lte('invoices.invoice_date', monthEnd).neq('invoices.status', 'void'),
      supabase.from('expenses').select('amount, expense_categories(name)')
        .gte('expense_date', monthStart).lte('expense_date', monthEnd).in('status', ['approved', 'paid']),
      supabase.from('goods_received').select('total_cost, received_date').eq('status', 'accepted')
        .gte('received_date', monthStart).lte('received_date', monthEnd),
    ])
    const revenue = (invLines ?? []).reduce((s, l) => s + Number(l.line_total), 0)
    const cogs = (cogsData ?? []).reduce((s, g) => s + Number(g.total_cost ?? 0), 0)
    const totalExp = (exps ?? []).reduce((s, e) => s + Number(e.amount), 0)
    const gross = revenue - cogs; const net = gross - totalExp
    const rows: Row[] = [
      { id: '1', line: 'Revenue', amount: revenue },
      { id: '2', line: 'Cost of goods', amount: -cogs },
      { id: '3', line: 'Gross profit', amount: gross },
      { id: '4', line: 'Operating expenses', amount: -totalExp },
      { id: '5', line: 'Net profit', amount: net },
    ]
    body = <><RangeForm tab={tab} from={from} to={to} />
      <Totals rows={[{ id: '1', revenue, cogs, net }]} keys={[['revenue', 'Revenue'], ['cogs', 'COGS'], ['net', 'Net profit']]} />
      <DataTable filename={`pl-${from}-${to}`} rows={rows} empty="No data." columns={[
        { key: 'line', header: 'Line item' }, { key: 'amount', header: 'Amount', kind: 'money' },
      ]} /></>
  } else if (tab === 'stock') {
    const { data } = await supabase.from('v_stock_valuation').select('*').order('retail_value', { ascending: false })
    const rows: Row[] = (data ?? []).map(r => ({
      id: r.product_id, sku: r.sku, name: r.name, line: r.line,
      on_hand: Number(r.on_hand ?? 0), cost_value: Number(r.cost_value ?? 0),
      retail_value: Number(r.retail_value ?? 0), margin: Number(r.margin_pct ?? 0),
    }))
    body = <>
      <Totals rows={rows} keys={[['on_hand', 'Total units'], ['cost_value', 'Cost value'], ['retail_value', 'Retail value']]} />
      <DataTable filename="stock-valuation" searchPlaceholder="Search product" rows={rows} empty="No stock data." columns={[
        { key: 'sku', header: 'SKU' }, { key: 'name', header: 'Product' }, { key: 'line', header: 'Line' },
        { key: 'on_hand', header: 'On hand', kind: 'number' }, { key: 'cost_value', header: 'Cost value', kind: 'money' },
        { key: 'retail_value', header: 'Retail value', kind: 'money' }, { key: 'margin', header: 'Margin %', kind: 'number' },
      ]} /></>
  } else if (tab === 'delivery') {
    const { data } = await supabase.from('v_delivery_performance').select('*').order('total_deliveries', { ascending: false })
    const rows: Row[] = (data ?? []).map(r => ({
      id: r.rider_id, rider: r.rider_name,
      total: Number(r.total_deliveries ?? 0), delivered: Number(r.delivered ?? 0),
      failed: Number(r.failed ?? 0), on_time: Number(r.on_time ?? 0),
      avg_hrs: r.avg_hours != null ? Number(r.avg_hours) : null,
    }))
    body = <>
      <Totals rows={rows} keys={[['total', 'Total deliveries'], ['delivered', 'Delivered'], ['failed', 'Failed'], ['on_time', 'On time']]} />
      <DataTable filename="delivery-performance" rows={rows} empty="No delivery data." columns={[
        { key: 'rider', header: 'Rider' }, { key: 'total', header: 'Total', kind: 'number' },
        { key: 'delivered', header: 'Delivered', kind: 'number' }, { key: 'failed', header: 'Failed', kind: 'number' },
        { key: 'on_time', header: 'On time', kind: 'number' }, { key: 'avg_hrs', header: 'Avg hours', kind: 'number' },
      ]} /></>
  }

  return (
    <div>
      <PageHeader title="Reports" description="Every table can be exported to CSV." />
      <nav className="mb-4 flex flex-wrap gap-1">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/reports?tab=${k}`} className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', k === tab ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>{l}</Link>
        ))}
      </nav>
      {body}
    </div>
  )
}

function RangeForm({ tab, from, to }: { tab: string; from: string; to: string }) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-2">
      <input type="hidden" name="tab" value={tab} />
      <label className="space-y-1 text-sm"><span className="block text-muted-foreground">From</span><Input type="date" name="from" defaultValue={from} /></label>
      <label className="space-y-1 text-sm"><span className="block text-muted-foreground">To</span><Input type="date" name="to" defaultValue={to} /></label>
      <Button type="submit" variant="outline">Show</Button>
    </form>
  )
}

function Totals({ rows, keys }: { rows: Row[]; keys: [string, string][] }) {
  return (
    <div className="mb-4 grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px, 1fr))` }}>
      {keys.map(([k, label]) => {
        const sum = rows.reduce((s, r) => s + Number(r[k] ?? 0), 0)
        return (
          <Card key={k}><CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-semibold tabular-nums">{k === 'qty' ? sum.toLocaleString('en-KE') : money(sum)}</p>
          </CardContent></Card>
        )
      })}
    </div>
  )
}
