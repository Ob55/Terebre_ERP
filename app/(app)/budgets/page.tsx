import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { BudgetForm } from './budget-form'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Budgets' }

function monthIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default async function BudgetsPage(props: { searchParams: Promise<Record<string, string>> }) {
  await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const now = new Date()
  const month = typeof sp.month === 'string' && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : monthIso(now)
  const monthStart = month + '-01'
  const nextMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)
  const monthEnd = new Date(nextMonth.getTime() - 86400000).toISOString().slice(0, 10)
  const supabase = await createClient()

  const [{ data: categories }, { data: budgets }, { data: expenses }] = await Promise.all([
    supabase.from('expense_categories').select('id, name, group').order('group').order('name'),
    supabase.from('budgets').select('category_id, amount').eq('month', monthStart),
    supabase.from('expenses').select('category_id, amount')
      .gte('expense_date', monthStart).lte('expense_date', monthEnd)
      .neq('status', 'rejected'),
  ])

  const cats = categories ?? []
  const budgetRows = (budgets ?? []).map((b) => ({ category_id: b.category_id as string, amount: Number(b.amount) }))
  const actuals: Record<string, number> = {}
  for (const e of expenses ?? []) {
    if (e.category_id) actuals[e.category_id] = (actuals[e.category_id] ?? 0) + Number(e.amount)
  }

  const totalBudget = budgetRows.reduce((s, b) => s + b.amount, 0)
  const totalSpent = Object.values(actuals).reduce((s, a) => s + a, 0)
  const totalPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 2 + i, 1)
    return { value: monthIso(d), label: d.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }
  })

  return (
    <div className="max-w-4xl">
      <PageHeader title="Budgets" description="Monthly expense budgets by category." />
      <nav className="mb-4 flex flex-wrap gap-1">
        {months.map((m) => (
          <a key={m.value} href={`/budgets?month=${m.value}`}
             className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', m.value === month ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>
            {m.label}
          </a>
        ))}
      </nav>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Total budget</p>
          <p className="text-xl font-semibold tabular-nums">{money(totalBudget)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Total spent</p>
          <p className={cn('text-xl font-semibold tabular-nums', totalPct >= 100 ? 'text-red-600' : totalPct >= 80 ? 'text-amber-600' : '')}>{money(totalSpent)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Remaining</p>
          <p className={cn('text-xl font-semibold tabular-nums', totalBudget - totalSpent < 0 ? 'text-red-600' : '')}>{money(totalBudget - totalSpent)}</p>
        </CardContent></Card>
      </div>
      <BudgetForm month={month} categories={cats} budgets={budgetRows} actuals={actuals} />
    </div>
  )
}
