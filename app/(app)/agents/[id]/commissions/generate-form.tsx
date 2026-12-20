'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFormAction } from '@/lib/use-form-action'
import { FormMessage } from '@/components/form-message'
import { generateCommission } from './actions'

export function GenerateCommission({ agentId }: { agentId: string }) {
  const [state, action, pending] = useFormAction(generateCommission)
  const today = new Date()
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10)
  const lastOfPrevMonth = new Date(today.getFullYear(), today.getMonth(), 0).toISOString().slice(0, 10)
  const firstOfPrevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString().slice(0, 10)

  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="agent_id" value={agentId} />
      <div className="space-y-1.5">
        <Label htmlFor="period_start">From</Label>
        <Input id="period_start" name="period_start" type="date" defaultValue={firstOfPrevMonth} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="period_end">To</Label>
        <Input id="period_end" name="period_end" type="date" defaultValue={lastOfPrevMonth} required />
      </div>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        {pending ? 'Generating...' : 'Generate'}
      </Button>
      <FormMessage state={state} />
    </form>
  )
}
