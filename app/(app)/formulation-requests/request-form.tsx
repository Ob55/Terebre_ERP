'use client'

import { createFormulationRequest } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

export function RequestForm({ customers, defaultCustomer }: {
  customers: { id: string; label: string }[]; defaultCustomer?: string
}) {
  const [state, action, pending] = useFormAction(createFormulationRequest)
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="customer_id">Customer</Label>
        <select id="customer_id" name="customer_id" defaultValue={defaultCustomer} className={selectClass} required>
          <option value="">Choose a customer…</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">What does the customer need?</Label>
        <Textarea id="description" name="description" rows={3} required placeholder="Describe their health concern and what kind of formulation they are looking for" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="health_conditions">Health conditions</Label>
          <Textarea id="health_conditions" name="health_conditions" rows={2} placeholder="Diabetes, hypertension, etc." />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="current_medicines">Current medicines</Label>
          <Textarea id="current_medicines" name="current_medicines" rows={2} placeholder="Metformin, etc." />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="allergies">Allergies</Label>
        <Input id="allergies" name="allergies" placeholder="Known allergies" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" rows={2} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="consent_given" /> Customer has given consent to share health information
      </label>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Create request'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
