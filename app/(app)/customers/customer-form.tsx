'use client'

import Link from 'next/link'
import { createCustomer, updateCustomer } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'
import { displayPhone } from '@/lib/phone'

export type Customer = {
  id: string; customer_no: string; full_name: string; phone: string; email: string | null
  location: string | null; type: string; notes: string | null; active: boolean
  source?: string | null; date_of_birth?: string | null; gender?: string | null
  county?: string | null; town?: string | null; contact_channel?: string | null
  introducer_type?: string | null; introducer_name?: string | null; introducer_phone?: string | null
}

export function CustomerForm({ customer, canEdit = true, returnTo }: {
  customer?: Customer; canEdit?: boolean; isAdmin?: boolean; returnTo?: string // isAdmin is accepted but unused: new customers are dated the day they are added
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
          <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={displayPhone(c?.phone)} placeholder="07XX XXX XXX" required />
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
        <div className="space-y-1.5">
          <Label htmlFor="source">How did they hear about us?</Label>
          <select id="source" name="source" defaultValue={c?.source ?? ''} className={selectClass}>
            <option value="">Not specified</option>
            <option value="friend_family">Friend / family</option>
            <option value="existing_customer">Existing customer</option>
            <option value="staff">Staff member</option>
            <option value="agent">Agent</option>
            <option value="event">Event</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="social_media">Social media</option>
            <option value="radio_tv">Radio / TV</option>
            <option value="label_qr">Label / QR code</option>
            <option value="clinic">Clinic</option>
            <option value="employer">Employer</option>
            <option value="search">Search</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gender">Gender</Label>
          <select id="gender" name="gender" defaultValue={c?.gender ?? ''} className={selectClass}>
            <option value="">Not specified</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="county">County</Label><Input id="county" name="county" defaultValue={c?.county ?? ''} placeholder="e.g. Nairobi" /></div>
        <div className="space-y-1.5"><Label htmlFor="town">Town</Label><Input id="town" name="town" defaultValue={c?.town ?? ''} placeholder="e.g. Westlands" /></div>
        <div className="space-y-1.5"><Label htmlFor="date_of_birth">Date of birth</Label><Input id="date_of_birth" name="date_of_birth" type="date" defaultValue={c?.date_of_birth ?? ''} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="contact_channel">Preferred contact</Label>
          <select id="contact_channel" name="contact_channel" defaultValue={c?.contact_channel ?? ''} className={selectClass}>
            <option value="">Not set</option>
            <option value="sms">SMS</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="call">Phone call</option>
            <option value="email">Email</option>
          </select>
        </div>
      </fieldset>
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-muted-foreground">Who introduced them?</legend>
        <div className="space-y-1.5">
          <Label htmlFor="introducer_type">Introducer</Label>
          <select id="introducer_type" name="introducer_type" defaultValue={c?.introducer_type ?? 'none'} className={selectClass}>
            <option value="none">No one</option>
            <option value="customer">Existing customer</option>
            <option value="staff">Terebra staff</option>
            <option value="agent">Sales agent / stockist</option>
            <option value="other">Someone else</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="introducer_name">Introducer name</Label><Input id="introducer_name" name="introducer_name" defaultValue={c?.introducer_name ?? ''} placeholder="Name of the person who referred them" /></div>
        <div className="space-y-1.5"><Label htmlFor="introducer_phone">Introducer phone</Label><Input id="introducer_phone" name="introducer_phone" type="tel" inputMode="tel" defaultValue={c?.introducer_phone ?? ''} placeholder="07XX XXX XXX" /></div>
        {c && <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} /> Active</label>}
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="notes">Notes</Label><Textarea id="notes" name="notes" rows={2} defaultValue={c?.notes ?? ''} /></div>
      </fieldset>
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
