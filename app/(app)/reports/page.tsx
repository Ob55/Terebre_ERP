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
      ]} /></>
  } else {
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
  }

  return (
    <div>
      <PageHeader title="Reports" description="Every table can be exported to CSV." />
      <nav className="mb-4 flex flex-wrap gap-1">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/reports?tab=${k}`} className={cn('rounded-md px-3 py-1.5 text-sm', k === tab ? 'bg-foreground text-background' : 'hover:bg-muted')}>{l}</Link>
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
