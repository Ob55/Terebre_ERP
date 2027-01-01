'use client'

import { useState } from 'react'
import { saveProduct } from './actions'
import { BRAND, CATEGORIES, buildSku, packLabel, productNumber } from '@/lib/sku'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'

export type Product = {
  id?: string; sku: string; name: string; line: string; unit: string; pack_size: string | null
  type: 'stock' | 'custom'; cost_price: number; sell_price: number; low_stock_level: number; active: boolean
  product_line?: string | null; sell_online?: boolean; min_order_qty?: number; member_discount_pct?: number
  cleared_for_sale?: boolean; kebs_permit_ref?: string | null; image_url?: string | null; description?: string | null
}

const LINES = CATEGORIES.map((c) => c.line)

export type ExistingProduct = { sku: string; name: string; line: string }

export function ProductForm({ product, canEdit, lines, existing = [] }: { product?: Product; canEdit: boolean; lines: string[]; existing?: ExistingProduct[] }) {
  const [state, action, pending] = useFormAction(saveProduct)
  const p = product
  const allLines = [...new Set([...LINES, ...lines])]
  return (
    <form onSubmit={action} className="space-y-4">
      {p?.id && <input type="hidden" name="id" value={p.id} />}
      {!p?.id && <SkuBuilder existing={existing} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 disabled:opacity-90">
        {p?.id && <>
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
        <div className="space-y-1.5"><Label htmlFor="pack_size">Pack</Label><Input id="pack_size" name="pack_size" placeholder="e.g. 1 x 60 g" defaultValue={p?.pack_size ?? ''} /></div>
        </>}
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
        <div className="space-y-1.5">
          <Label htmlFor="product_line">Product line</Label>
          <select id="product_line" name="product_line" defaultValue={p?.product_line ?? ''} className={selectClass}>
            <option value="">Not set</option>
            <option value="herbal_teas">Herbal teas</option>
            <option value="extracts">Extracts</option>
            <option value="ointments">Ointments</option>
            <option value="cashew">Cashew</option>
            <option value="flours">Flours</option>
            <option value="supplements">Supplements</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="min_order_qty">Min order qty</Label><Input id="min_order_qty" name="min_order_qty" type="number" step="1" min="1" defaultValue={p?.min_order_qty ?? 1} /></div>
        <div className="space-y-1.5"><Label htmlFor="member_discount_pct">Member discount %</Label><Input id="member_discount_pct" name="member_discount_pct" type="number" step="0.01" min="0" max="100" defaultValue={p?.member_discount_pct ?? 0} /></div>
        <div className="space-y-1.5"><Label htmlFor="kebs_permit_ref">KEBS permit number</Label><Input id="kebs_permit_ref" name="kebs_permit_ref" defaultValue={p?.kebs_permit_ref ?? ''} /></div>
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-3"><Label htmlFor="description">Description (shown in shop)</Label><Input id="description" name="description" defaultValue={p?.description ?? ''} placeholder="e.g. Heart & Circulation Herbal Tonic Tea" /></div>
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-3"><Label htmlFor="image_url">Image URL</Label><Input id="image_url" name="image_url" defaultValue={p?.image_url ?? ''} placeholder="e.g. /products/amani-calm-jar.jpg" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Active (can be sold)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sell_online" defaultChecked={p?.sell_online ?? false} /> Available online</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="cleared_for_sale" defaultChecked={p?.cleared_for_sale ?? false} /> Cleared for sale (KEBS mark granted)</label>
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

// New product in the price-list format: category, name, size and pack build the SKU and the pack label.
function SkuBuilder({ existing }: { existing: ExistingProduct[] }) {
  const [cat, setCat] = useState(CATEGORIES[0].code)
  const [otherCode, setOtherCode] = useState('')
  const [otherLine, setOtherLine] = useState('')
  const [otherUnit, setOtherUnit] = useState<'pack' | 'bottle'>('pack')
  const [name, setName] = useState('')
  const known = CATEGORIES.find((c) => c.code === cat)
  const [size, setSize] = useState('60')
  const [sizeUnit, setSizeUnit] = useState<string>(CATEGORIES[0].sizeUnit)
  const [packs, setPacks] = useState('1')

  const code = known ? known.code : otherCode.trim().toUpperCase()
  const line = known ? known.line : otherLine.trim()
  const unit = known ? known.unit : otherUnit
  const n = Number(size), k = Number(packs)
  const ready = !!code && /^[A-Z]{2,3}$/.test(code) && n > 0 && k >= 1 && !!name.trim()
  const num = ready ? productNumber(existing, code, name) : null
  const sku = ready ? buildSku({ category: code, number: num!.number, size: n, sizeUnit, packs: k }) : ''
  const pack = n > 0 && k >= 1 ? packLabel({ unit, size: n, sizeUnit, packs: k }) : ''
  const names = [...new Set(existing.filter((e) => e.sku.startsWith(`${BRAND}-${code}-`)).map((e) => e.name))]

  return (
    <div className="space-y-4">
      <input type="hidden" name="sku" value={sku} />
      <input type="hidden" name="line" value={line} />
      <input type="hidden" name="unit" value={unit} />
      <input type="hidden" name="pack_size" value={pack} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <select id="category" value={cat} className={selectClass} onChange={(e) => {
            setCat(e.target.value)
            const c = CATEGORIES.find((x) => x.code === e.target.value)
            if (c) setSizeUnit(c.sizeUnit)
          }}>
            {CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.line} ({c.code})</option>)}
            <option value="">Other…</option>
          </select>
        </div>
        <div className="space-y-1.5 lg:col-span-2">
          <Label htmlFor="name">Product name</Label>
          <Input id="name" name="name" list="product-names" required value={name} onChange={(e) => setName(e.target.value)}
                 placeholder={known?.code === 'EO' ? 'e.g. Eczema Extract Oil' : 'e.g. Joint Comfort Herbal Tonic Tea'} />
          <datalist id="product-names">{names.map((x) => <option key={x} value={x} />)}</datalist>
        </div>
        {!known && <>
          <div className="space-y-1.5"><Label htmlFor="cat_code">Category code</Label>
            <Input id="cat_code" value={otherCode} onChange={(e) => setOtherCode(e.target.value)} maxLength={3} placeholder="e.g. CN" className="uppercase" required /></div>
          <div className="space-y-1.5"><Label htmlFor="cat_line">Category name</Label>
            <Input id="cat_line" value={otherLine} onChange={(e) => setOtherLine(e.target.value)} placeholder="e.g. Cashew Nuts" required /></div>
          <div className="space-y-1.5"><Label htmlFor="cat_unit">Sold as</Label>
            <select id="cat_unit" value={otherUnit} onChange={(e) => setOtherUnit(e.target.value as 'pack' | 'bottle')} className={selectClass}>
              <option value="pack">Packs</option><option value="bottle">Bottles</option>
            </select></div>
        </>}
        <div className="space-y-1.5">
          <Label htmlFor="size">Size</Label>
          <div className="flex gap-2">
            <Input id="size" type="number" min="1" step="1" required value={size} onChange={(e) => setSize(e.target.value)} />
            <select aria-label="Size unit" value={sizeUnit} onChange={(e) => setSizeUnit(e.target.value)} className={`${selectClass} w-24`}>
              {['g', 'kg', 'ml', 'l'].map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="packs">{unit === 'bottle' ? 'Bottles' : 'Packs'} in this item</Label>
          <Input id="packs" type="number" min="1" max="99" step="1" required value={packs} onChange={(e) => setPacks(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm">
        <span><span className="text-muted-foreground">SKU</span> <span className="font-mono font-medium">{sku || '—'}</span></span>
        <span><span className="text-muted-foreground">Pack</span> <span className="font-medium">{pack || '—'}</span></span>
        {num && <span className="text-muted-foreground">{num.isNew ? `New product number ${String(num.number).padStart(3, '0')}` : 'Another pack of an existing product'}</span>}
      </div>
    </div>
  )
}
