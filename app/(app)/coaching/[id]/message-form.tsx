'use client'

import { useFormAction } from '@/lib/use-form-action'
import { sendCoachMessage } from './actions'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

export function CoachMessageForm({ customerId }: { customerId: string }) {
  const [state, action, pending] = useFormAction(sendCoachMessage)
  return (
    <form onSubmit={action} className="space-y-2">
      <input type="hidden" name="customer_id" value={customerId} />
      <Textarea name="body" placeholder="Type a message..." required rows={2} />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Sending...' : 'Send'}</Button>
        {state && 'error' in state && <p className="text-sm text-destructive">{state.error}</p>}
      </div>
    </form>
  )
}
