'use client'

import { addMeasurement } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'

export function MeasurementForm({ customerId }: { customerId: string }) {
  const [state, action, pending] = useFormAction(addMeasurement, { resetOnOk: true })
  return (
    <form onSubmit={action} className="mt-4 space-y-3 border-t pt-4">
      <p className="text-sm font-medium">Add measurement</p>
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="measurement_type">Type</Label>
          <select id="measurement_type" name="measurement_type" className={selectClass} required>
            <option value="blood_pressure">Blood pressure</option>
            <option value="glucose">Glucose</option>
            <option value="weight">Weight</option>
            <option value="waist">Waist</option>
            <option value="hba1c">HbA1c</option>
            <option value="cholesterol">Cholesterol</option>
            <option value="steps">Steps</option>
            <option value="heart_rate">Heart rate</option>
            <option value="temperature">Temperature</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="value_numeric">Value</Label>
          <Input id="value_numeric" name="value_numeric" type="number" step="any" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="unit">Unit</Label>
          <Input id="unit" name="unit" placeholder="e.g. mmHg, mg/dL" />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Saving...' : 'Record'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
