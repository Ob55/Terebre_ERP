'use client'

import { createTarget } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

export function TargetForm() {
  const [state, action, pending] = useFormAction(createTarget, { resetOnOk: true })
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)

  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="period">Period</Label>
          <select id="period" name="period" className="w-full rounded-lg border bg-background px-3 py-2 text-sm">
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
            <option value="quarterly">Quarterly</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="start_date">Start</Label>
          <Input id="start_date" name="start_date" type="date" required defaultValue={monthStart} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="end_date">End</Label>
          <Input id="end_date" name="end_date" type="date" required defaultValue={monthEnd} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="target_revenue">Revenue target (Ksh)</Label>
          <Input id="target_revenue" name="target_revenue" type="number" min={0} step={1000} placeholder="500000" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="target_orders">Orders target</Label>
          <Input id="target_orders" name="target_orders" type="number" min={0} placeholder="50" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="target_new_customers">New customers target</Label>
          <Input id="target_new_customers" name="target_new_customers" type="number" min={0} placeholder="10" />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Creating...' : 'Create target'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
