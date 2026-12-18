'use client'

import { useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { savePo } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormMessage, selectClass } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'
import { money } from '@/lib/format'

type Product = { id: string; name: string; cost_price: number; available: number | null }
type Mix = { id: string; name: string }
export type PoFormLine = { key: number; kind: 'product' | 'mix'; product_id: string; custom_mix_id: string; description: string; qty: string; unit_cost: string; so_line_id: string | null }
type Po = { id: string; supplier_id: string; required_date: string | null; notes: string | null; lines: PoFormLine[] }

let seq = 1000
const blank = (): PoFormLine => ({ key: ++seq, kind: 'product', product_id: '', custom_mix_id: '', description: '', qty: '1', unit_cost: '', so_line_id: null })

export function PoForm({ suppliers, products, mixes, po, defaultSupplier, defaultProduct, isAdmin }: {
  suppliers: { id: string; name: string }[]; products: Product[]; mixes: Mix[]; po?: Po
  defaultSupplier?: string; defaultProduct?: string; isAdmin: boolean
}) {
  const [state, action, pending] = useFormAction(savePo)
  const [lines, setLines] = useState<PoFormLine[]>(po?.lines.length ? po.lines : [{ ...blank(), product_id: defaultProduct ?? '' }])
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const set = (key: number, patch: Partial<PoFormLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const costOf = (l: PoFormLine) => (l.unit_cost !== '' ? Number(l.unit_cost) : l.kind === 'product' ? byId.get(l.product_id)?.cost_price ?? 0 : 0)
  const total = lines.reduce((s, l) => s + Number(l.qty || 0) * costOf(l), 0)

  return (
    <form onSubmit={action} className="space-y-6">
      {po && <input type="hidden" name="id" value={po.id} />}
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <Card>
        <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="supplier_id">Supplier</Label>
            <select id="supplier_id" name="supplier_id" required defaultValue={po?.supplier_id ?? defaultSupplier ?? (suppliers.length === 1 ? suppliers[0].id : '')} className={selectClass}>
              <option value="" disabled>Choose…</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="required_date">Required by</Label>
            <Input id="required_date" name="required_date" type="date" defaultValue={po?.required_date ?? ''} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {lines.map((l, idx) => {
            const linked = !!l.so_line_id
            return (
              <div key={l.key} className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-12">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Type</Label>
                  <select aria-label="Line type" value={l.kind} disabled={linked} className={selectClass}
                          onChange={(e) => set(l.key, { kind: e.target.value as PoFormLine['kind'], unit_cost: '' })}>
                    <option value="product">Product</option>
                    <option value="mix">Custom mix</option>
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-5">
                  <Label>{l.kind === 'product' ? 'Product' : 'Custom mix'}{linked && ' (from a sales order)'}</Label>
                  {l.kind === 'product' ? (
                    <select aria-label="Product" value={l.product_id} required disabled={linked} className={selectClass}
                            onChange={(e) => set(l.key, { product_id: e.target.value, unit_cost: '' })}>
                      <option value="" disabled>Choose…</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.available !== null ? ` · ${p.available} available` : ''}</option>)}
                    </select>
                  ) : (
                    <select aria-label="Custom mix" value={l.custom_mix_id} required disabled={linked} className={selectClass}
                            onChange={(e) => set(l.key, { custom_mix_id: e.target.value })}>
                      <option value="" disabled>Choose…</option>
                      {mixes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  )}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Qty</Label>
                  <Input aria-label="Quantity" type="number" min="0.01" step="any" required disabled={linked} value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value })} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Unit cost</Label>
                  <Input aria-label="Unit cost" type="number" min="0" step="0.01" disabled={linked} value={l.unit_cost !== '' ? l.unit_cost : costOf(l) || ''}
                         onChange={(e) => set(l.key, { unit_cost: e.target.value })} />
                </div>
                <div className="flex items-center justify-end gap-1 sm:col-span-1">
                  {lines.length > 1 && !linked && (
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${idx + 1}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}><X /></Button>
                  )}
                </div>
              </div>
            )
          })}
          <div className="flex items-center justify-between">
            <Button type="button" variant="outline" onClick={() => setLines([...lines, blank()])}><Plus /> Add line</Button>
            <p className="font-semibold tabular-nums">Total {money(total)}</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes for the supplier</Label>
            <Textarea id="notes" name="notes" rows={2} defaultValue={po?.notes ?? ''} />
          </div>
          {!po && <ManualEntryFields isAdmin={isAdmin} dateLabel="PO date" />}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="submit_now" /> Send to the supplier now (otherwise saved as a draft)</label>
        </CardContent>
      </Card>
      <div className="flex items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>{pending ? 'Saving…' : po ? 'Save PO' : 'Create PO'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
