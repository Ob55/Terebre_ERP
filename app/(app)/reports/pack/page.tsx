import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Management Pack' }

function monthIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default async function ManagementPackPage(props: { searchParams: Promise<Record<string, string>> }) {
  await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const now = new Date()
  const month = typeof sp.month === 'string' && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : monthIso(now)
  const monthStart = month + '-01'
  const nextMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)
  const monthEnd = new Date(nextMonth.getTime() - 86400000).toISOString().slice(0, 10)
  const monthLabel = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1).toLocaleDateString('en-KE', { month: 'long', year: 'numeric' })
  const supabase = await createClient()

  const [
    { data: invoiceLines },
    { data: payments },
    { data: expenses },
    { data: costOfGoods },
    { data: budgets },
    { data: invoices },
    { data: customers },
  ] = await Promise.all([
    supabase.from('invoice_lines').select('line_total, invoices!inner(invoice_date, status)')
      .gte('invoices.invoice_date', monthStart).lte('invoices.invoice_date', monthEnd).neq('invoices.status', 'void'),
    supabase.from('payments').select('amount, received_at').neq('match_status', 'void')
      .gte('received_at', `${monthStart}T00:00:00+03:00`).lte('received_at', `${monthEnd}T23:59:59+03:00`),
    supabase.from('expenses').select('amount, category_id, expense_categories(name, group)')
      .gte('expense_date', monthStart).lte('expense_date', monthEnd).in('status', ['approved', 'paid']),
    supabase.from('goods_received').select('total_cost, received_date').eq('status', 'accepted')
      .gte('received_date', monthStart).lte('received_date', monthEnd),
    supabase.from('budgets').select('amount, category_id').eq('month', monthStart),
    supabase.from('invoices').select('id').gte('invoice_date', monthStart).lte('invoice_date', monthEnd).neq('status', 'void'),
    supabase.from('customers').select('id').gte('created_at', `${monthStart}T00:00:00+03:00`).lte('created_at', `${monthEnd}T23:59:59+03:00`),
  ])

  const revenue = (invoiceLines ?? []).reduce((s, l) => s + Number(l.line_total), 0)
  const collections = (payments ?? []).reduce((s, p) => s + Number(p.amount), 0)
  const cogs = (costOfGoods ?? []).reduce((s, g) => s + Number(g.total_cost ?? 0), 0)
  const grossProfit = revenue - cogs
  const gpMargin = revenue > 0 ? Math.round((grossProfit / revenue) * 100) : 0

  const expensesByGroup = new Map<string, number>()
  for (const e of expenses ?? []) {
    const group = (e.expense_categories as unknown as { name: string; group: string } | null)?.group ?? 'Other'
    expensesByGroup.set(group, (expensesByGroup.get(group) ?? 0) + Number(e.amount))
  }
  const totalExpenses = [...expensesByGroup.values()].reduce((s, v) => s + v, 0)
  const netProfit = grossProfit - totalExpenses
  const npMargin = revenue > 0 ? Math.round((netProfit / revenue) * 100) : 0

  const totalBudget = (budgets ?? []).reduce((s, b) => s + Number(b.amount), 0)
  const budgetVariance = totalBudget > 0 ? totalExpenses - totalBudget : 0

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 2 + i, 1)
    return { value: monthIso(d), label: d.toLocaleDateString('en-KE', { month: 'short', year: '2-digit' }) }
  })

  return (
    <div className="max-w-4xl">
      <PageHeader title="Management Pack" description={`Monthly summary for ${monthLabel}.`} />
      <nav className="mb-6 flex flex-wrap gap-1">
        {months.map((m) => (
          <a key={m.value} href={`/reports/pack?month=${m.value}`}
             className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', m.value === month ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
            {m.label}
          </a>
        ))}
      </nav>

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <Kpi label="Revenue" value={money(revenue)} />
        <Kpi label="Collections" value={money(collections)} />
        <Kpi label="Gross profit" value={money(grossProfit)} sub={`${gpMargin}% margin`} color={grossProfit >= 0 ? 'green' : 'red'} />
        <Kpi label="Net profit" value={money(netProfit)} sub={`${npMargin}% margin`} color={netProfit >= 0 ? 'green' : 'red'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">P&L Summary</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <tbody>
                <Row label="Revenue (invoiced)" value={revenue} bold />
                <Row label="Cost of goods received" value={-cogs} />
                <Row label="Gross profit" value={grossProfit} bold />
                <tr><td colSpan={2} className="pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operating expenses</td></tr>
                {[...expensesByGroup.entries()].sort((a, b) => b[1] - a[1]).map(([g, v]) => (
                  <Row key={g} label={`  ${g}`} value={-v} />
                ))}
                <Row label="Total expenses" value={-totalExpenses} bold />
                <tr className="border-t border-t-2"><td className="pt-2 font-bold">Net profit</td><td className={cn('pt-2 text-right font-bold tabular-nums', netProfit < 0 ? 'text-red-600' : '')}>{money(netProfit)}</td></tr>
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Budget vs Actual</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span>Budget</span><span className="tabular-nums">{money(totalBudget)}</span></div>
              <div className="flex justify-between"><span>Actual expenses</span><span className="tabular-nums">{money(totalExpenses)}</span></div>
              <div className="flex justify-between font-semibold">
                <span>Variance</span>
                <span className={cn('tabular-nums', budgetVariance > 0 ? 'text-red-600' : 'text-green-600')}>
                  {budgetVariance > 0 ? '+' : ''}{money(budgetVariance)}
                </span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Activity</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span>Invoices raised</span><span className="tabular-nums">{(invoices ?? []).length}</span></div>
              <div className="flex justify-between"><span>New customers</span><span className="tabular-nums">{(customers ?? []).length}</span></div>
              <div className="flex justify-between"><span>Payments received</span><span className="tabular-nums">{(payments ?? []).length}</span></div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Kpi({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: 'green' | 'red' }) {
  return (
    <Card><CardContent className="pt-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('text-lg font-semibold tabular-nums', color === 'red' ? 'text-red-600' : color === 'green' ? 'text-green-600' : '')}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </CardContent></Card>
  )
}

function Row({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <tr><td className={cn('py-0.5', bold && 'font-semibold')}>{label}</td>
    <td className={cn('py-0.5 text-right tabular-nums', bold && 'font-semibold', value < 0 && 'text-red-600')}>{money(Math.abs(value))}{value < 0 ? ' −' : ''}</td></tr>
  )
}
