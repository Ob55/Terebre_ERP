'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { ImageOff, Loader2, Minus, Plus, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { ShopProduct } from '@/lib/shop/patient'
import { placeOrder } from './actions'

const kes = (n: number) => 'Ksh ' + n.toLocaleString('en-KE')
const MAX = 10

export function Shop({ products, added, location }: { products: ShopProduct[]; added: string[]; location: string }) {
  const router = useRouter()
  const limit = (p: ShopProduct) => Math.min(MAX, p.available)
  const [cart, setCart] = useState<Record<string, number>>(() =>
    Object.fromEntries(products.filter((p) => added.includes(p.id) && p.available > 0).map((p) => [p.id, 1])))
  const [delivery, setDelivery] = useState(false)
  const [address, setAddress] = useState(location)
  const [key, setKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const setQty = (p: ShopProduct, qty: number) => {
    setKey(null)
    setError(null)
    setCart((c) => ({ ...c, [p.id]: Math.max(0, Math.min(limit(p), qty)) }))
  }
  const basket = products.filter((p) => cart[p.id])
  const count = basket.reduce((s, p) => s + cart[p.id], 0), total = basket.reduce((s, p) => s + cart[p.id] * p.price, 0)
  const missing = products.filter((p) => added.includes(p.id) && p.available <= 0)
  const lines = [...new Set(products.map((p) => p.line))]

  const order = () => start(async () => {
    setError(null)
    const k = key ?? crypto.randomUUID()
    setKey(k)
    const r = await placeOrder({ key: k, delivery, address, items: basket.map((p) => ({ product_id: p.id, qty: cart[p.id] })) })
    if ('error' in r) setError(r.error)
    else router.push(`/portal/shop/${r.key}`)
  })

  const stepper = (p: ShopProduct) => (
    <div className="flex items-center gap-0.5">
      <button type="button" onClick={() => setQty(p, cart[p.id] - 1)} aria-label={`Less ${p.name}`} className="grid size-7 place-items-center rounded-md ring-1 ring-black/10 hover:bg-muted"><Minus className="size-3" /></button>
      <span className="w-6 text-center text-xs font-semibold tabular-nums" aria-live="polite">{cart[p.id]}</span>
      <button type="button" onClick={() => setQty(p, cart[p.id] + 1)} disabled={cart[p.id] >= limit(p)} aria-label={`More ${p.name}`} className="grid size-7 place-items-center rounded-md ring-1 ring-black/10 hover:bg-muted disabled:opacity-40"><Plus className="size-3" /></button>
    </div>
  )

  return (
    <div className="space-y-6">
      {missing.length > 0 && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          Out of stock now: {missing.map((p) => p.name).join(', ')}. Call us on +254 726 535597.
        </p>
      )}
      {lines.map((line) => (
        <section key={line}>
          <h2 className="mb-3 text-base font-semibold">{line}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.filter((p) => p.line === line).map((p) => (
              <li key={p.id} className="group overflow-hidden rounded-xl bg-card neu-raised">
                {p.image_url ? (
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e8f5e0] p-4">
                    <Image src={p.image_url} alt={p.name} fill className="object-contain drop-shadow-sm" sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 bg-[#e8f5e0]">
                    <ImageOff className="size-6 text-[#7ED957]/60" />
                    <span className="text-[11px] text-muted-foreground">Image to be updated</span>
                  </div>
                )}
                <div className="flex flex-col gap-2 p-3">
                  <div>
                    <p className="text-sm font-semibold leading-snug">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{p.pack}</p>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-sm font-bold tabular-nums">{kes(p.price)}</p>
                    {p.available <= 0 ? <span className="text-xs text-muted-foreground">Out of stock</span>
                      : cart[p.id] ? stepper(p)
                      : <Button type="button" onClick={() => setQty(p, 1)} aria-label={`Add ${p.name}, ${p.pack}`} className="h-8 rounded-lg bg-sidebar px-3 text-xs text-white hover:bg-sidebar/90"><ShoppingCart className="size-3.5" /> Add</Button>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {products.length === 0 && <p className="rounded-2xl bg-card p-10 text-center text-sm text-muted-foreground neu-raised">No products yet. Check back soon.</p>}

      {count > 0 && (
        <>
          <section id="basket" className="scroll-mt-4 space-y-5 rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold">Your basket</h2>
            <ul className="divide-y">
              {basket.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0">
                  {p.image_url && (
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-[#e8e4df]">
                      <Image src={p.image_url} alt={p.name} fill className="object-cover" sizes="56px" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{p.name}</p><p className="text-sm text-muted-foreground">{p.pack} · {kes(p.price * cart[p.id])}</p></div>
                  {stepper(p)}
                </li>
              ))}
            </ul>
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">How do you want to get it?</legend>
              {[[false, 'Pick up at Sharp Center, Muthaiga'], [true, 'Deliver to me (we agree the delivery fee with you)']].map(([v, label]) => (
                <label key={String(v)} className="flex min-h-10 items-center gap-3 text-sm">
                  <input type="radio" name="delivery" checked={delivery === v} onChange={() => { setDelivery(v as boolean); setKey(null) }} className="size-4 shrink-0 accent-[#3F7A22]" /> {label}
                </label>
              ))}
              {delivery && (
                <div className="space-y-2">
                  <Label htmlFor="address">Delivery address</Label>
                  <Input id="address" value={address} maxLength={300} onChange={(e) => { setAddress(e.target.value); setKey(null) }} className="h-11 rounded-lg text-sm" />
                </div>
              )}
            </fieldset>
            <div className="flex items-center justify-between border-t pt-4 font-semibold"><span>Total</span><span className="text-lg tabular-nums">{kes(total)}</span></div>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</p>}
            <Button type="button" onClick={order} disabled={pending} className="h-12 w-full rounded-xl bg-sidebar text-[15px] font-medium text-white hover:bg-sidebar/90">
              {pending && <Loader2 className="size-4 animate-spin" />} {pending ? 'Placing order\u2026' : 'Order and pay with M-Pesa'}
            </Button>
          </section>
          <a href="#basket" className="sticky bottom-0 flex h-12 items-center justify-between rounded-xl bg-sidebar px-5 text-sm font-medium text-white shadow-lg md:hidden">
            <span className="flex items-center gap-2"><ShoppingCart className="size-4" /> {count} in basket</span><span className="tabular-nums">{kes(total)}</span>
          </a>
        </>
      )}
    </div>
  )
}
