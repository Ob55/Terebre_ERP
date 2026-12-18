'use client'

import { FileDown, Send } from 'lucide-react'
import { sendStatement } from './statement-actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

// The statement starts on the day the customer was added (their account date), not at the start of the year.
export function StatementForm({ customerId, canSend, startDate }: { customerId: string; canSend: boolean; startDate: string }) {
  const [state, action, pending] = useFormAction(sendStatement)
  const today = new Date().toISOString().slice(0, 10)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="space-y-1.5"><Label htmlFor="from">From</Label><Input id="from" name="from" type="date" defaultValue={startDate} /></div>
      <div className="space-y-1.5"><Label htmlFor="to">To</Label><Input id="to" name="to" type="date" defaultValue={today} /></div>
      <Button type="button" variant="outline" onClick={(e) => {
        const form = e.currentTarget.form!
        const q = new URLSearchParams({ from: form.from.value, to: form.to.value })
        window.open(`/api/customers/${customerId}/statement?${q}`, '_blank')
      }}>
        <FileDown /> PDF
      </Button>
      {canSend && <Button type="submit" variant="outline" disabled={pending}><Send /> {pending ? 'Sending…' : 'Send to customer'}</Button>}
      <FormMessage state={state} />
    </form>
  )
}
