'use client'

import { useActionState } from 'react'
import { registerUrls, simulatePayment } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

export function RegisterButton({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(registerUrls, null)
  return (
    <form action={action} className="flex items-center gap-3">
      <Button type="submit" disabled={disabled || pending}>{pending ? 'Registering…' : 'Register callback URLs with Safaricom'}</Button>
      <FormMessage state={state} />
    </form>
  )
}

export function SimulateForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useFormAction(simulatePayment)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5"><Label htmlFor="sim_ref">Account number</Label><Input id="sim_ref" name="bill_ref" placeholder="TB-2026-0001" required /></div>
      <div className="space-y-1.5"><Label htmlFor="sim_amt">Amount</Label><Input id="sim_amt" name="amount" type="number" min="1" required className="w-32" /></div>
      <Button type="submit" variant="outline" disabled={disabled || pending}>{pending ? 'Sending…' : 'Simulate paybill payment'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
