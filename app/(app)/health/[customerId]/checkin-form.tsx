'use client'

import { recordCheckin } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

export function CheckinForm({ customerId }: { customerId: string }) {
  const [state, action, pending] = useFormAction(recordCheckin, { resetOnOk: true })
  return (
    <form onSubmit={action} className="mt-4 space-y-3 border-t pt-4">
      <p className="text-sm font-medium">Daily check-in</p>
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="mood">Mood (1-5)</Label>
          <Input id="mood" name="mood" type="number" min={1} max={5} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="energy">Energy (1-5)</Label>
          <Input id="energy" name="energy" type="number" min={1} max={5} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sleep_hours">Sleep (hours)</Label>
          <Input id="sleep_hours" name="sleep_hours" type="number" step="0.5" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="water_glasses">Water (glasses)</Label>
          <Input id="water_glasses" name="water_glasses" type="number" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="exercise_minutes">Exercise (min)</Label>
          <Input id="exercise_minutes" name="exercise_minutes" type="number" />
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="supplements_taken" /> Supplements taken
        </label>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Saving...' : 'Record check-in'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
