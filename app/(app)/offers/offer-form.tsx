'use client'

import { saveOffer } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Offer = {
  id: string; code: string; name: string; type: string; value: number
  min_order: number; max_discount: number | null; audience: string
  usage_limit: number | null; used_count: number; starts_at: string | null
  ends_at: string | null; active: boolean; notes: string | null
}

export function OfferForm({ offer, readOnly }: { offer?: Offer; readOnly?: boolean }) {
  const [state, action, pending] = useFormAction(saveOffer)
  return (
    <form onSubmit={action} className="space-y-4">
      {offer && <input type="hidden" name="id" value={offer.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="code">Code</Label>
          <Input id="code" name="code" required defaultValue={offer?.code ?? ''} disabled={readOnly} placeholder="e.g. WELCOME20" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required defaultValue={offer?.name ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="type">Discount type</Label>
          <select id="type" name="type" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" defaultValue={offer?.type ?? 'percent'} disabled={readOnly}>
            <option value="percent">Percentage</option>
            <option value="amount">Fixed amount (Ksh)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="value">Value</Label>
          <Input id="value" name="value" type="number" min={0} step="0.01" required defaultValue={offer?.value ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="audience">Audience</Label>
          <select id="audience" name="audience" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" defaultValue={offer?.audience ?? 'all'} disabled={readOnly}>
            <option value="all">All customers</option>
            <option value="new">New customers only</option>
            <option value="returning">Returning customers</option>
            <option value="wholesale">Wholesale</option>
            <option value="agent">Agent sales</option>
            <option value="member">Members</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="min_order">Minimum order (Ksh)</Label>
          <Input id="min_order" name="min_order" type="number" min={0} step="0.01" defaultValue={offer?.min_order ?? 0} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="max_discount">Maximum discount (Ksh)</Label>
          <Input id="max_discount" name="max_discount" type="number" min={0} step="0.01" defaultValue={offer?.max_discount ?? ''} disabled={readOnly} placeholder="No limit" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="usage_limit">Usage limit</Label>
          <Input id="usage_limit" name="usage_limit" type="number" min={1} defaultValue={offer?.usage_limit ?? ''} disabled={readOnly} placeholder="Unlimited" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="starts_at">Starts</Label>
          <Input id="starts_at" name="starts_at" type="date" defaultValue={offer?.starts_at?.slice(0, 10) ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ends_at">Ends</Label>
          <Input id="ends_at" name="ends_at" type="date" defaultValue={offer?.ends_at?.slice(0, 10) ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" name="notes" rows={2} defaultValue={offer?.notes ?? ''} disabled={readOnly} />
        </div>
        {offer && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={offer.active} disabled={readOnly} /> Active
          </label>
        )}
      </div>
      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : offer ? 'Save changes' : 'Create offer'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
