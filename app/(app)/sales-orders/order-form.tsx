'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { createSalesOrder } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormMessage, selectClass } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'
import { money } from '@/lib/format'

type Product = { id: string; name: string; sku: string; sell_price: number; available: number | null; type: string }
type Mix = { id: string; name: string; customer_id: string | null; default_price: number | null }
type Line = {
  key: number; kind: 'product' | 'mix' | 'new_mix'; product_id: string; custom_mix_id: string
  new_mix: { name: string; recipe_text: string }; qty: string; unit_price: string; discount: string
}

let seq = 0
const blank = (): Line => ({ key: ++seq, kind: 'product', product_id: '', custom_mix_id: '', new_mix: { name: '', recipe_text: '' }, qty: '1', unit_price: '', discount: '' })

export function OrderForm({ customers, products, mixes, defaultCustomer, isAdmin, paybill }: {
  customers: { id: string; label: string }[]; products: Product[]; mixes: Mix[]
  defaultCustomer?: string; isAdmin: boolean; paybill: string | null
}) {
  const [state, action, pending] = useFormAction(createSalesOrder)
  const [customer, setCustomer] = useState(defaultCustomer ?? '')
  const [lines, setLines] = useState<Line[]>([blank()])
  const [orderDiscount, setOrderDiscount] = useState('')
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const mixById = useMemo(() => new Map(mixes.map((m) => [m.id, m])), [mixes])
  const customerMixes = mixes.filter((m) => !m.customer_id || m.customer_id === customer)

  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const priceOf = (l: Line) => {
    if (l.unit_price !== '') return Number(l.unit_price)
    if (l.kind === 'product') return byId.get(l.product_id)?.sell_price ?? 0
    if (l.kind === 'mix') return mixById.get(l.custom_mix_id)?.default_price ?? 0
    return 0
  }
  const lineTotal = (l: Line) => Math.max(0, Number(l.qty || 0) * Number(priceOf(l)) - Number(l.discount || 0))
  const subtotal = lines.reduce((s, l) => s + Number(l.qty || 0) * Number(priceOf(l)), 0)
  const discounts = lines.reduce((s, l) => s + Number(l.discount || 0), 0) + Number(orderDiscount || 0)
  const total = Math.max(0, subtotal - discounts)

  return (
    <form onSubmit={action} className="space-y-6">
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <Card>
        <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="min-w-72 flex-1 space-y-1.5">
            <Label htmlFor="customer_id">Customer</Label>
            <select id="customer_id" name="customer_id" value={customer} onChange={(e) => setCustomer(e.target.value)} className={selectClass} required>
              <option value="" disabled>Choose a customer…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <Link href="/customers/new?return_to=order" className="pb-2 text-sm underline">New customer</Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {lines.map((l, idx) => {
            const p = l.kind === 'product' ? byId.get(l.product_id) : undefined
            const short = p && p.type === 'stock' && p.available !== null && Number(l.qty) > p.available
            const priceLocked = l.kind === 'product' && !isAdmin
            return (
              <div key={l.key} className="rounded-lg border p-3 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground w-5">{idx + 1}.</span>
                  <select aria-label="Line type" value={l.kind} className={`${selectClass} w-48`}
                          onChange={(e) => set(l.key, { kind: e.target.value as Line['kind'], unit_price: '' })}>
                    <option value="product">Catalogue product</option>
                    <option value="mix">Existing custom mix</option>
                    <option value="new_mix">New custom mix</option>
                  </select>
                  {lines.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="ml-auto" aria-label={`Remove line ${idx + 1}`}
                            onClick={() => setLines(lines.filter((x) => x.key !== l.key))}><X /></Button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-6 space-y-1.5">
                    {l.kind === 'product' && (
                      <>
                        <Label>Product</Label>
                        <select aria-label="Product" value={l.product_id} required className={selectClass}
                                onChange={(e) => set(l.key, { product_id: e.target.value, unit_price: '' })}>
                          <option value="" disabled>Choose…</option>
                          {products.map((pr) => (
                            <option key={pr.id} value={pr.id}>
                              {pr.name} · {money(pr.sell_price)}{pr.type === 'stock' ? ` · ${pr.available ?? 0} available` : ''}
                            </option>
                          ))}
                        </select>
                        {short && <p className="text-xs text-amber-700">Only {p!.available} available. The order will still be taken; stock goes negative until goods arrive.</p>}
                      </>
                    )}
                    {l.kind === 'mix' && (
                      <>
                        <Label>Custom mix</Label>
                        <select aria-label="Custom mix" value={l.custom_mix_id} required className={selectClass}
                                onChange={(e) => set(l.key, { custom_mix_id: e.target.value, unit_price: '' })}>
                          <option value="" disabled>{customerMixes.length ? 'Choose…' : 'No mixes for this customer yet'}</option>
                          {customerMixes.map((m) => <option key={m.id} value={m.id}>{m.name}{m.default_price ? ` · ${money(m.default_price)}` : ''}</option>)}
                        </select>
                      </>
                    )}
                    {l.kind === 'new_mix' && (
                      <>
                        <Label>New mix name</Label>
                        <Input aria-label="New mix name" value={l.new_mix.name} required onChange={(e) => set(l.key, { new_mix: { ...l.new_mix, name: e.target.value } })} />
                        <Textarea aria-label="Formulation" placeholder="Formulation from Dr. Githae: ingredients, proportions, pack size" rows={2}
                                  value={l.new_mix.recipe_text} onChange={(e) => set(l.key, { new_mix: { ...l.new_mix, recipe_text: e.target.value } })} />
                      </>
                    )}
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label>Qty</Label>
                    <Input aria-label="Quantity" type="number" min="0.01" step="any" value={l.qty} required onChange={(e) => set(l.key, { qty: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label>Unit price</Label>
                    <Input aria-label="Unit price" type="number" min="0" step="0.01" readOnly={priceLocked}
                           title={priceLocked ? 'Catalogue price. Use a discount to adjust.' : undefined}
                           required={l.kind !== 'product'}
                           value={l.unit_price !== '' ? l.unit_price : priceOf(l) || ''}
                           onChange={(e) => set(l.key, { unit_price: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label>Discount</Label>
                    <Input aria-label="Line discount" type="number" min="0" step="0.01" value={l.discount} placeholder="0" onChange={(e) => set(l.key, { discount: e.target.value })} />
                  </div>
                </div>
                <p className="text-right text-sm tabular-nums">{money(lineTotal(l))}</p>
              </div>
            )
          })}
          <Button type="button" variant="outline" onClick={() => setLines([...lines, blank()])}><Plus /> Add line</Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-6 pt-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes and delivery instructions{discounts > 0 && <span className="text-destructive"> (reason for discount required)</span>}</Label>
              <Textarea id="notes" name="notes" rows={3} required={discounts > 0} />
            </div>
            <ManualEntryFields isAdmin={isAdmin} dateLabel="Order date" />
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums">{money(subtotal)}</span></div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="order_discount" className="font-normal text-muted-foreground">Order discount</Label>
              <Input id="order_discount" name="order_discount" type="number" min="0" step="0.01" className="w-32 text-right" placeholder="0"
                     value={orderDiscount} onChange={(e) => setOrderDiscount(e.target.value)} />
            </div>
            {discounts > 0 && <div className="flex justify-between"><span className="text-muted-foreground">All discounts</span><span className="tabular-nums">−{money(discounts)}</span></div>}
            <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>Invoice total</span><span className="tabular-nums">{money(total)}</span></div>
            <p className="text-xs text-muted-foreground">
              Saving issues the invoice now, due in 7 days{paybill ? `. Customer pays Paybill ${paybill}, account = invoice number` : ''}.
            </p>
            <label className="flex items-center gap-2 pt-2"><input type="checkbox" name="send_now" defaultChecked /> Send the invoice to the customer by SMS and email</label>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-4">
        <Button type="submit" size="lg" disabled={pending || !customer}>{pending ? 'Saving…' : 'Save order and issue invoice'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
