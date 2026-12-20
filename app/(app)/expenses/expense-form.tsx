'use client'

import { createExpense } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

type Category = { id: string; name: string }

export function ExpenseForm({ categories }: { categories: Category[] }) {
  const [state, action, pending] = useFormAction(createExpense)
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="category_id">Category</Label>
          <select id="category_id" name="category_id" className={selectClass} required>
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (Ksh)</Label>
          <Input id="amount" name="amount" type="number" min="1" step="0.01" required placeholder="0.00" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="expense_date">Date</Label>
          <Input id="expense_date" name="expense_date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="receipt_url">Receipt URL (optional)</Label>
          <Input id="receipt_url" name="receipt_url" type="url" placeholder="https://..." />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={2} required placeholder="What was the expense for?" />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Create expense'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
