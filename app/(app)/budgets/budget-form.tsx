'use client'

import { bulkSaveBudgets } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormMessage } from '@/components/form-message'
import { cn } from '@/lib/utils'

type Category = { id: string; name: string; group: string }
type BudgetRow = { category_id: string; amount: number }

const kes = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', minimumFractionDigits: 0 })

export function BudgetForm({ month, categories, budgets, actuals }: {
  month: string; categories: Category[]; budgets: BudgetRow[]; actuals: Record<string, number>
}) {
  const [state, onSubmit, pending] = useFormAction(bulkSaveBudgets)
  const groups = [...new Set(categories.map((c) => c.group))]
  const budgetMap = Object.fromEntries(budgets.map((b) => [b.category_id, b.amount]))

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <input type="hidden" name="month" value={month} />
      {groups.map((g) => {
        const cats = categories.filter((c) => c.group === g)
        return (
          <div key={g}>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{g}</h3>
            <div className="grid gap-3 xl:grid-cols-2">
              {cats.map((c) => {
                const budget = budgetMap[c.id] ?? 0
                const actual = actuals[c.id] ?? 0
                const pct = budget > 0 ? Math.round((actual / budget) * 100) : 0
                const over80 = budget > 0 && pct >= 80
                const over100 = budget > 0 && pct >= 100
                return (
                  <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
                    <input type="hidden" name="category_id" value={c.id} />
                    <span className="w-40 text-sm font-medium">{c.name}</span>
                    <div className="w-32">
                      <Input type="number" name="amount" step="0.01" min="0" defaultValue={budget || ''} placeholder="Budget" className="h-8 text-sm" />
                    </div>
                    <div className="flex flex-1 items-center gap-3 text-sm">
                      <span className="text-muted-foreground">Spent: {kes.format(actual)}</span>
                      {budget > 0 && (
                        <>
                          <div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-muted">
                            <div className={cn('h-full rounded-full', over100 ? 'bg-red-500' : over80 ? 'bg-amber-500' : 'bg-green-500')} style={{ width: `${Math.min(pct, 100)}%` }} />
                          </div>
                          <span className={cn('font-medium tabular-nums', over100 ? 'text-red-600' : over80 ? 'text-amber-600' : 'text-green-600')}>{pct}%</span>
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save budgets'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
