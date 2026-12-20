'use client'

import { createReferralCode } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

type Customer = { id: string; full_name: string; customer_no: string }

export function GenerateCodeForm({ customers }: { customers: Customer[] }) {
  const [state, action, pending] = useFormAction(createReferralCode)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <div className="flex-1 space-y-1">
        <Label>Customer</Label>
        <select name="customer_id" required className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm">
          <option value="">Choose customer...</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.customer_no})</option>)}
        </select>
      </div>
      <div className="w-32 space-y-1">
        <Label>Reward (Ksh)</Label>
        <Input name="reward_value" type="number" min={0} defaultValue={500} />
      </div>
      <div className="w-32 space-y-1">
        <Label>Max uses</Label>
        <Input name="max_uses" type="number" min={1} placeholder="Unlimited" />
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Generating...' : 'Generate code'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
