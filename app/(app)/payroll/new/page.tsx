'use client'

import { createPayrollRun } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { FormShell } from '@/components/form-shell'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const now = new Date()

export default function NewPayrollPage() {
  const [state, action, pending] = useFormAction(createPayrollRun)
  return (
    <FormShell title="New payroll run" description="Start a payroll run for a month. Add payslips after creating.">
      <form onSubmit={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="period_month">Month</Label>
            <select id="period_month" name="period_month" className={selectClass} required defaultValue={now.getMonth() + 1}>
              {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="period_year">Year</Label>
            <select id="period_year" name="period_year" className={selectClass} required defaultValue={now.getFullYear()}>
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Creating…' : 'Create payroll run'}</Button>
          <FormMessage state={state} />
        </div>
      </form>
    </FormShell>
  )
}
