'use client'

import { openPeriod, closePeriod } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const now = new Date()

type Period = { id: string; status: string; period_month: number; period_year: number } | null

export function PeriodActions({ period }: { period: Period }) {
  const [openState, openAction, openPending] = useFormAction(openPeriod)
  const [closeState, closeAction, closePending] = useFormAction(closePeriod)

  if (!period) {
    return (
      <form onSubmit={openAction} className="mt-4 flex flex-wrap items-end gap-3">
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
        <Button type="submit" disabled={openPending}>{openPending ? 'Opening…' : 'Open period'}</Button>
        <FormMessage state={openState} />
      </form>
    )
  }

  if (period.status === 'open') {
    return (
      <form onSubmit={closeAction} className="mt-3">
        <input type="hidden" name="period_id" value={period.id} />
        <div className="flex items-center gap-4">
          <Button type="submit" variant="destructive" disabled={closePending}>{closePending ? 'Closing…' : 'Close period'}</Button>
          <FormMessage state={closeState} />
        </div>
      </form>
    )
  }

  return null
}
