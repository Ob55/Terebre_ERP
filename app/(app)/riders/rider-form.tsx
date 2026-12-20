'use client'

import { saveRider } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Rider = {
  id: string; full_name: string; phone: string; email: string | null
  type: string; active: boolean; notes: string | null
}

export function RiderForm({ rider, readOnly }: { rider?: Rider; readOnly?: boolean }) {
  const [state, action, pending] = useFormAction(saveRider)
  return (
    <form onSubmit={action} className="space-y-4">
      {rider && <input type="hidden" name="id" value={rider.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Full name</Label>
          <Input id="full_name" name="full_name" required defaultValue={rider?.full_name ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" required defaultValue={rider?.phone ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={rider?.email ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="type">Type</Label>
          <select id="type" name="type" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" defaultValue={rider?.type ?? 'rider'} disabled={readOnly}>
            <option value="rider">Rider</option>
            <option value="courier">Courier</option>
            <option value="self">Self (staff delivery)</option>
          </select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" name="notes" rows={2} defaultValue={rider?.notes ?? ''} disabled={readOnly} />
        </div>
        {rider && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={rider.active} disabled={readOnly} /> Active
          </label>
        )}
      </div>
      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : rider ? 'Save changes' : 'Add rider'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
