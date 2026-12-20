'use client'

import { saveAgent } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Agent = {
  id: string; full_name: string; phone: string; email: string | null
  agent_code: string; territory: string | null; commission_rate: number
  commission_type: string; consignment_limit: number; status: string; notes: string | null
}

export function AgentForm({ agent, readOnly }: { agent?: Agent; readOnly?: boolean }) {
  const [state, action, pending] = useFormAction(saveAgent)
  return (
    <form onSubmit={action} className="space-y-4">
      {agent && <input type="hidden" name="id" value={agent.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Full name</Label>
          <Input id="full_name" name="full_name" required defaultValue={agent?.full_name ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent_code">Agent code</Label>
          <Input id="agent_code" name="agent_code" required defaultValue={agent?.agent_code ?? ''} disabled={readOnly} placeholder="e.g. AGT-001" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" required defaultValue={agent?.phone ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={agent?.email ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="territory">Territory</Label>
          <Input id="territory" name="territory" defaultValue={agent?.territory ?? ''} disabled={readOnly} placeholder="e.g. Nyeri County" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="commission_rate">Commission rate (%)</Label>
          <Input id="commission_rate" name="commission_rate" type="number" min={0} max={100} step="0.01" defaultValue={agent?.commission_rate ?? 10} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="commission_type">Commission type</Label>
          <select id="commission_type" name="commission_type" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" defaultValue={agent?.commission_type ?? 'percentage'} disabled={readOnly}>
            <option value="percentage">Percentage of sale</option>
            <option value="fixed">Fixed amount per sale</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="consignment_limit">Consignment limit (Ksh)</Label>
          <Input id="consignment_limit" name="consignment_limit" type="number" min={0} step="0.01" defaultValue={agent?.consignment_limit ?? 0} disabled={readOnly} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" name="notes" rows={2} defaultValue={agent?.notes ?? ''} disabled={readOnly} />
        </div>
        {agent && (
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <select id="status" name="status" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" defaultValue={agent.status} disabled={readOnly}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        )}
      </div>
      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : agent ? 'Save changes' : 'Add agent'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
