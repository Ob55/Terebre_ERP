'use client'

import Link from 'next/link'
import { createCustomer, updateCustomer } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'
import { displayPhone } from '@/lib/phone'

export type Customer = {
  id: string; customer_no: string; full_name: string; phone: string; email: string | null
  location: string | null; type: string; notes: string | null; active: boolean
}

export function CustomerForm({ customer, canEdit = true, isAdmin = false, returnTo }: {
  customer?: Customer; canEdit?: boolean; isAdmin?: boolean; returnTo?: string
}) {
  const [state, action, pending] = useFormAction(customer ? updateCustomer : createCustomer)
  const c = customer
  return (
    <form onSubmit={action} className="space-y-4">
      {c && <input type="hidden" name="id" value={c.id} />}
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" defaultValue={c?.full_name} required autoFocus={!c} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">M-Pesa phone number</Label>
          <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={displayPhone(c?.phone)} placeholder="0712 345 678" required />
        </div>
        <div className="space-y-1.5"><Label htmlFor="email">Email (optional)</Label><Input id="email" name="email" type="email" defaultValue={c?.email ?? ''} /></div>
        <div className="space-y-1.5"><Label htmlFor="location">Location</Label><Input id="location" name="location" defaultValue={c?.location ?? ''} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="type">Customer type</Label>
          <select id="type" name="type" defaultValue={c?.type ?? 'individual'} className={selectClass}>
            <option value="individual">Individual</option><option value="retailer">Retailer</option>
            <option value="clinic">Clinic</option><option value="other">Other</option>
          </select>
        </div>
        {c && <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} /> Active</label>}
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="notes">Notes</Label><Textarea id="notes" name="notes" rows={2} defaultValue={c?.notes ?? ''} /></div>
      </fieldset>
      {!c && <ManualEntryFields isAdmin={isAdmin} dateLabel="Account opened on" />}
      {state?.dup && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm space-y-2">
          <p>
            <Link href={`/customers/${state.dup.id}`} className="font-medium underline">{state.dup.label}</Link> already has this number.
            Use that account, or tick below if this really is a different person.
          </p>
          <label className="flex items-center gap-2"><input type="checkbox" name="allow_duplicate" /> Create a separate account anyway</label>
        </div>
      )}
      {canEdit && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : c ? 'Save changes' : returnTo === 'order' ? 'Create and start order' : 'Create customer'}
          </Button>
          <FormMessage state={state?.dup ? null : state} />
        </div>
      )}
    </form>
  )
}
