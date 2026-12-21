'use client'

import { Send, FileDown } from 'lucide-react'
import { resendDeliveryNote } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button, buttonVariants } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

export function DnSendButton({ dnId, sent }: { dnId: string; sent: boolean }) {
  const [state, action, pending] = useFormAction(resendDeliveryNote)
  return (
    <form onSubmit={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="dn_id" value={dnId} />
      <Button type="submit" disabled={pending}><Send /> {pending ? 'Sending...' : sent ? 'Resend to customer' : 'Send to customer'}</Button>
      <a href={`/api/delivery-notes/${dnId}/pdf`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}><FileDown /> PDF</a>
      <FormMessage state={state} />
    </form>
  )
}
