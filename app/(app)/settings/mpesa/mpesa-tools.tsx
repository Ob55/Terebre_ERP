'use client'

import { useActionState } from 'react'
import { connectPaybill, registerUrls, simulatePayment } from './actions'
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

export function ConnectPaybill({ connected }: { connected: boolean }) {
  const [state, action, pending] = useFormAction(connectPaybill)
  if (connected) return (
    <form onSubmit={action} className="flex items-center gap-3">
      <Button type="submit" name="off" value="1" variant="outline" disabled={pending}
              onClick={(e) => { if (!window.confirm('Staff will have to confirm every website code by hand. Turn it off?')) e.preventDefault() }}>Turn off</Button>
      <FormMessage state={state} />
    </form>
  )
  return (
    <form onSubmit={action} autoComplete="off" className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="cp_key">Live consumer key</Label><Input id="cp_key" name="key" type="password" autoComplete="off" required /></div>
        <div className="space-y-1.5"><Label htmlFor="cp_secret">Live consumer secret</Label><Input id="cp_secret" name="secret" type="password" autoComplete="off" required /></div>
      </div>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={pending}>{pending ? 'Connecting…' : 'Connect Paybill'}</Button><FormMessage state={state} /></div>
      <p className="text-xs text-muted-foreground">Used once to register with Safaricom, and never saved. Safaricom accepts this once per Paybill; to change it later, remove the old address in the M-Pesa organisation portal first.</p>
    </form>
  )
}
