'use client'

import { useActionState, useState } from 'react'
import { supplierSetPoStatus } from '../../actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormMessage } from '@/components/form-message'

export function SupplierPoActions({ poId, status }: { poId: string; status: string }) {
  const [state, action, pending] = useActionState(supplierSetPoStatus, null)
  const [rejecting, setRejecting] = useState(false)
  const btn = (s: string, label: string, variant: 'default' | 'outline' = 'outline') => (
    <form action={action}>
      <input type="hidden" name="po_id" value={poId} /><input type="hidden" name="status" value={s} />
      <Button type="submit" variant={variant} disabled={pending}>{label}</Button>
    </form>
  )
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status === 'submitted' && <>{btn('accepted', 'Accept order', 'default')}{!rejecting && <Button variant="outline" onClick={() => setRejecting(true)}>Reject</Button>}</>}
        {status === 'accepted' && btn('in_production', 'In production')}
        {['accepted', 'in_production'].includes(status) && btn('ready', 'Ready for collection', 'default')}
      </div>
      {rejecting && (
        <form action={action} className="flex flex-wrap gap-2">
          <input type="hidden" name="po_id" value={poId} /><input type="hidden" name="status" value="rejected" />
          <Input name="reason" required placeholder="Why can't you supply this order?" className="max-w-md" autoFocus />
          <Button type="submit" variant="destructive" disabled={pending}>Reject order</Button>
          <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>Cancel</Button>
        </form>
      )}
      <FormMessage state={state} />
    </div>
  )
}
