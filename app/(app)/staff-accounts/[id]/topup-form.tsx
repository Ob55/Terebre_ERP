'use client'

import { topUpFloat, sweepAccount } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

export function TopUpForm({ accountId }: { accountId: string }) {
  const [state, onSubmit, pending] = useFormAction(topUpFloat)
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="account_id" value={accountId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Amount (KES)</Label>
          <Input type="number" name="amount" step="0.01" min="0.01" required placeholder="5000" />
        </div>
        <div className="space-y-1.5">
          <Label>Payment reference</Label>
          <Input type="text" name="reference" required placeholder="M-Pesa or bank ref" />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Processing…' : 'Top up float'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}

export function SweepForm({ accountId }: { accountId: string }) {
  const [state, onSubmit, pending] = useFormAction(sweepAccount)
  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name="account_id" value={accountId} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>{pending ? 'Sweeping…' : 'Sweep to carry-over limit'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
