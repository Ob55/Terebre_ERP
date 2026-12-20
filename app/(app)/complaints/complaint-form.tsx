'use client'

import { saveComplaint } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Customer = { id: string; full_name: string; customer_no: string }

export function ComplaintForm({ customers, readOnly }: { customers: Customer[]; readOnly?: boolean }) {
  const [state, action, pending] = useFormAction(saveComplaint)
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="customer_id">Customer</Label>
          <select id="customer_id" name="customer_id" required className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" disabled={readOnly}>
            <option value="">Choose customer...</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.customer_no})</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <select id="category" name="category" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" disabled={readOnly}>
            <option value="product">Product</option>
            <option value="delivery">Delivery</option>
            <option value="service">Service</option>
            <option value="billing">Billing</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="priority">Priority</Label>
          <select id="priority" name="priority" className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm" disabled={readOnly}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="so_id">Related order (optional)</Label>
          <Input id="so_id" name="so_id" placeholder="Sales order ID" disabled={readOnly} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={3} required disabled={readOnly} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="notes">Internal notes</Label>
          <Textarea id="notes" name="notes" rows={2} disabled={readOnly} />
        </div>
      </div>
      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : 'Log complaint'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
