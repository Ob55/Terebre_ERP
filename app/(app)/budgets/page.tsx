import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { BudgetForm } from './budget-form'
import { StatBar, TabNav } from '@/components/record'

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
    <div>
      <PageHeader title="Budgets" description="Monthly expense budgets by category." />
      <TabNav label="Months" current={month} tabs={months.map((m) => ({ key: m.value, label: m.label, href: `/budgets?month=${m.value}` }))} />
      <StatBar items={[
        { label: 'Total budget', value: money(totalBudget) },
        { label: 'Total spent', value: money(totalSpent), note: totalBudget > 0 ? `${totalPct}% of the budget` : 'No budget set' },
        { label: totalBudget - totalSpent < 0 ? 'Over budget by' : 'Remaining', value: money(Math.abs(totalBudget - totalSpent)) },
      ]} />
      <BudgetForm month={month} categories={cats} budgets={budgetRows} actuals={actuals} />
    </div>
  )
}
