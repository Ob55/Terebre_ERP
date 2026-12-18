'use client'

import { saveProduct } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'

export type Product = {
  id?: string; sku: string; name: string; line: string; unit: string; pack_size: string | null
  type: 'stock' | 'custom'; cost_price: number; sell_price: number; low_stock_level: number; active: boolean
}

const LINES = ['Herbal teas', 'Cashew', 'Flours']

export function ProductForm({ product, canEdit, lines }: { product?: Product; canEdit: boolean; lines: string[] }) {
  const [state, action, pending] = useFormAction(saveProduct)
  const p = product
  const allLines = [...new Set([...LINES, ...lines])]
  return (
    <form onSubmit={action} className="space-y-4">
      {p?.id && <input type="hidden" name="id" value={p.id} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 disabled:opacity-90">
        <div className="space-y-1.5"><Label htmlFor="sku">SKU</Label><Input id="sku" name="sku" defaultValue={p?.sku} required /></div>
        <div className="space-y-1.5 lg:col-span-2"><Label htmlFor="name">Name</Label><Input id="name" name="name" defaultValue={p?.name} required /></div>
        <div className="space-y-1.5">
          <Label htmlFor="line">Product line</Label>
          <Input id="line" name="line" list="lines" defaultValue={p?.line ?? LINES[0]} required />
          <datalist id="lines">{allLines.map((l) => <option key={l} value={l} />)}</datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="unit">Unit</Label>
          <select id="unit" name="unit" defaultValue={p?.unit ?? 'pack'} className={selectClass}>
            {['pack', 'gram', 'bottle', 'kg', 'piece'].map((u) => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="pack_size">Pack size</Label><Input id="pack_size" name="pack_size" placeholder="e.g. 100 g" defaultValue={p?.pack_size ?? ''} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="type">Type</Label>
          <select id="type" name="type" defaultValue={p?.type ?? 'stock'} className={selectClass}>
            <option value="stock">Stock (held in inventory)</option>
            <option value="custom">Made to order (no stock)</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="cost_price">Cost price (KES)</Label><Input id="cost_price" name="cost_price" type="number" step="0.01" min="0" defaultValue={p?.cost_price ?? 0} required /></div>
        <div className="space-y-1.5"><Label htmlFor="sell_price">Selling price (KES)</Label><Input id="sell_price" name="sell_price" type="number" step="0.01" min="0" defaultValue={p?.sell_price ?? 0} required /></div>
        <div className="space-y-1.5"><Label htmlFor="low_stock_level">Low-stock level</Label><Input id="low_stock_level" name="low_stock_level" type="number" step="1" min="0" defaultValue={p?.low_stock_level ?? 0} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Active (can be sold)</label>
      </fieldset>
      {canEdit ? (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : p?.id ? 'Save changes' : 'Create product'}</Button>
          <FormMessage state={state} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Only Admin can change products and prices.</p>
      )}
    </form>
  )
}
