'use client'

import { createSubscription } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

type Customer = { id: string; full_name: string; customer_no: string }
type Product = { id: string; name: string; sku: string }

export function NewSubscriptionForm({ customers, products }: { customers: Customer[]; products: Product[] }) {
  const [state, action, pending] = useFormAction(createSubscription)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <div className="flex-1 min-w-[200px] space-y-1">
        <Label>Customer</Label>
        <select name="customer_id" required className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm">
          <option value="">Choose customer...</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.customer_no})</option>)}
        </select>
      </div>
      <div className="flex-1 min-w-[200px] space-y-1">
        <Label>Product</Label>
        <select name="product_id" required className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm">
          <option value="">Choose product...</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
        </select>
      </div>
      <div className="w-24 space-y-1">
        <Label>Qty</Label>
        <Input name="qty" type="number" min={1} step="0.001" defaultValue={1} />
      </div>
      <div className="w-32 space-y-1">
        <Label>Every (days)</Label>
        <Input name="interval_days" type="number" min={1} defaultValue={30} />
      </div>
      <div className="w-36 space-y-1">
        <Label>First due</Label>
        <Input name="next_due" type="date" />
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Creating...' : 'Create'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
