'use client'

import { useState } from 'react'
import { Bike, Check, Package, Send, X } from 'lucide-react'
import { assignRider, markDispatched, markOutForDelivery, markDelivered, markFailed } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Rider = { id: string; full_name: string }
type Zone = { id: string; name: string; fee: number }

export function AssignRiderForm({ dnId, riders, zones }: { dnId: string; riders: Rider[]; zones: Zone[] }) {
  const [state, action, pending] = useFormAction(assignRider)
  return (
    <form onSubmit={action} className="space-y-3">
      <input type="hidden" name="dn_id" value={dnId} />
      <div className="space-y-1.5">
        <Label htmlFor="rider_id">Rider / Courier</Label>
        <select id="rider_id" name="rider_id" required className="w-full rounded-lg border bg-background px-3 py-2 text-sm">
          <option value="">Select...</option>
          {riders.map((r) => <option key={r.id} value={r.id}>{r.full_name}</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="zone_id">Delivery zone</Label>
        <select id="zone_id" name="zone_id" className="w-full rounded-lg border bg-background px-3 py-2 text-sm">
          <option value="">None</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name} (Ksh {z.fee})</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="delivery_option">Delivery option</Label>
        <select id="delivery_option" name="delivery_option" className="w-full rounded-lg border bg-background px-3 py-2 text-sm">
          <option value="door">Door delivery</option>
          <option value="pickup">Pick-up point</option>
          <option value="parcel">Upcountry parcel</option>
        </select>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} size="sm"><Bike className="size-4" /> {pending ? 'Saving...' : 'Assign rider'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}

export function DispatchButton({ dnId }: { dnId: string }) {
  const [state, action, pending] = useFormAction(markDispatched)
  return (
    <form onSubmit={action}>
      <input type="hidden" name="dn_id" value={dnId} />
      <Button type="submit" disabled={pending} size="sm"
              onClick={(e) => { if (!confirm('Dispatch this delivery? A delivery code will be generated for the customer.')) e.preventDefault() }}>
        <Send className="size-4" /> {pending ? 'Dispatching...' : 'Mark dispatched'}
      </Button>
      <FormMessage state={state} />
    </form>
  )
}

export function OutForDeliveryButton({ dnId }: { dnId: string }) {
  const [state, action, pending] = useFormAction(markOutForDelivery)
  return (
    <form onSubmit={action}>
      <input type="hidden" name="dn_id" value={dnId} />
      <Button type="submit" disabled={pending} size="sm" variant="outline">
        <Package className="size-4" /> {pending ? 'Updating...' : 'Out for delivery'}
      </Button>
      <FormMessage state={state} />
    </form>
  )
}

export function DeliverForm({ dnId, hasCode }: { dnId: string; hasCode: boolean }) {
  const [state, action, pending] = useFormAction(markDelivered)
  return (
    <form onSubmit={action} className="space-y-3">
      <input type="hidden" name="dn_id" value={dnId} />
      {hasCode && (
        <div className="space-y-1.5">
          <Label htmlFor="delivery_code_input">Customer delivery code</Label>
          <Input id="delivery_code_input" name="delivery_code_input" placeholder="4-digit code" required maxLength={4} className="w-32" />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="received_by_name">Received by</Label>
        <Input id="received_by_name" name="received_by_name" placeholder="Customer name" />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} size="sm"><Check className="size-4" /> {pending ? 'Confirming...' : 'Confirm delivery'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}

export function FailForm({ dnId }: { dnId: string }) {
  const [show, setShow] = useState(false)
  const [state, action, pending] = useFormAction(markFailed)
  if (!show) return <Button type="button" variant="destructive" size="sm" onClick={() => setShow(true)}><X className="size-4" /> Report failed delivery</Button>
  return (
    <form onSubmit={action} className="space-y-3">
      <input type="hidden" name="dn_id" value={dnId} />
      <div className="space-y-1.5">
        <Label htmlFor="failed_reason">Reason</Label>
        <Textarea id="failed_reason" name="failed_reason" rows={2} required placeholder="Customer unreachable, wrong address, refused..." />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} size="sm" variant="destructive">{pending ? 'Saving...' : 'Confirm failed'}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setShow(false)}>Cancel</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
