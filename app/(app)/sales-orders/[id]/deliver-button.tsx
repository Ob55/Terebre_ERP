'use client'

import { useActionState } from 'react'
import { Truck } from 'lucide-react'
import { deliverOrder } from '../actions'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

export function DeliverButton({ soId, unpaid }: { soId: string; unpaid: boolean }) {
  const [state, action, pending] = useActionState(deliverOrder, null)
  return (
    <form action={action} className="flex items-center gap-3"
          onSubmit={(e) => {
            if (!confirm(unpaid
              ? 'This order is not fully paid. Deliver anyway? (SOP: new customers pay first unless the Lead approves credit.)'
              : 'Mark this order delivered? Stock will be reduced.')) e.preventDefault()
          }}>
      <input type="hidden" name="so_id" value={soId} />
      <Button type="submit" disabled={pending}><Truck /> {pending ? 'Saving…' : 'Mark delivered'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
