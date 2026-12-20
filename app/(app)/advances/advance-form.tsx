'use client'

import { requestAdvance } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

export function AdvanceForm() {
  const [state, action, pending] = useFormAction(requestAdvance)
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (Ksh)</Label>
          <Input id="amount" name="amount" type="number" min="1" step="0.01" required placeholder="0.00" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="accounting_deadline">Accounting deadline</Label>
          <Input id="accounting_deadline" name="accounting_deadline" type="date" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="purpose">Purpose</Label>
          <Textarea id="purpose" name="purpose" rows={2} required placeholder="What is the advance for?" />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Requesting…' : 'Request advance'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
