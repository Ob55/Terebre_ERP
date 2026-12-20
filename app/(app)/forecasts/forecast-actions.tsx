'use client'

import { generateForecast } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const now = new Date()

export function ForecastActions() {
  const [state, action, pending] = useFormAction(generateForecast)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="forecast_month">Month</Label>
        <select id="forecast_month" name="forecast_month" className={selectClass} required defaultValue={now.getMonth() + 2 > 12 ? 1 : now.getMonth() + 2}>
          {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="forecast_year">Year</Label>
        <select id="forecast_year" name="forecast_year" className={selectClass} required defaultValue={now.getMonth() + 2 > 12 ? now.getFullYear() + 1 : now.getFullYear()}>
          {[now.getFullYear(), now.getFullYear() + 1].map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Generating…' : 'Generate forecast'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
