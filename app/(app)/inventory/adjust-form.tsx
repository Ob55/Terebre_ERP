'use client'

import { adjustStock } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'

export function AdjustForm({ products }: { products: { id: string; label: string }[] }) {
  const [state, action, pending] = useFormAction(adjustStock, { resetOnOk: true })
  return (
    <form onSubmit={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="space-y-1.5 sm:col-span-4"><Label htmlFor="adj_product">Product</Label>
          <select id="adj_product" name="product_id" required defaultValue="" className={selectClass}>
            <option value="" disabled>Choose…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="adj_type">Type</Label>
          <select id="adj_type" name="type" className={selectClass} defaultValue="adjustment">
            <option value="adjustment">Adjustment</option><option value="opening">Opening stock</option>
          </select></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="adj_dir">Direction</Label>
          <select id="adj_dir" name="direction" className={selectClass} defaultValue="out">
            <option value="out">Reduce</option><option value="in">Increase</option>
          </select></div>
        <div className="space-y-1.5 sm:col-span-1"><Label htmlFor="adj_qty">Qty</Label><Input id="adj_qty" name="qty" type="number" min="0.01" step="any" required /></div>
        <div className="space-y-1.5 sm:col-span-3"><Label htmlFor="adj_reason">Reason</Label><Input id="adj_reason" name="reason" required placeholder="Count on 17 Dec, 2 damaged" /></div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" variant="outline" disabled={pending}>{pending ? 'Saving…' : 'Post adjustment'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
