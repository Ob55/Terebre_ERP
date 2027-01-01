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
      <button type="button" onClick={() => setQty(p, cart[p.id] - 1)} aria-label={`Less ${p.name}`} className="grid size-10 place-items-center rounded-lg ring-1 ring-black/10 hover:bg-muted"><Minus className="size-4" /></button>
      <span className="w-7 text-center text-base font-semibold tabular-nums" aria-live="polite">{cart[p.id]}</span>
      <button type="button" onClick={() => setQty(p, cart[p.id] + 1)} disabled={cart[p.id] >= limit(p)} aria-label={`More ${p.name}`} className="grid size-10 place-items-center rounded-lg ring-1 ring-black/10 hover:bg-muted disabled:opacity-40"><Plus className="size-4" /></button>
    </div>
  )

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
      <div className="space-y-10">
      {missing.length > 0 && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          Out of stock now: {missing.map((p) => p.name).join(', ')}. Call us on +254 726 535597.
        </p>
      )}
      {lines.map((line) => (
        <section key={line}>
          <h2 className="mb-4 text-xl font-semibold tracking-tight">{line}</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
            {products.filter((p) => p.line === line).map((p) => (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-2xl border bg-card">
                {p.image_url ? (
                  <div className="relative aspect-square w-full overflow-hidden bg-accent">
                    <Image src={p.image_url} alt={p.name} fill className="object-contain" sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
                  </div>
                ) : (
                  <div className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 bg-accent">
                    <ImageOff className="size-7 text-[#4A8C2A]/60" />
                    <span className="text-sm text-muted-foreground">Image to be updated</span>
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div>
                    <p className="text-base font-semibold leading-snug">{p.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{p.pack}</p>
                  </div>
                  <div className="flex min-h-10 flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-semibold tabular-nums">{kes(p.price)}</p>
                    {p.available <= 0 ? <span className="text-sm text-muted-foreground">Out of stock</span>
                      : cart[p.id] ? stepper(p)
                      : <Button type="button" onClick={() => setQty(p, 1)} aria-label={`Add ${p.name}, ${p.pack}`} className="h-10 rounded-xl bg-sidebar px-4 text-sm text-white hover:bg-sidebar/90"><ShoppingCart className="size-3.5" /> Add</Button>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {products.length === 0 && <p className="rounded-2xl bg-card border p-10 text-base text-muted-foreground">No products yet. Check back soon.</p>}

      </div>
      {count === 0 ? (
        <aside className="sticky top-0 hidden rounded-2xl border p-7 xl:block">
          <h2 className="text-xl font-semibold tracking-tight">Your basket</h2>
          <p className="mt-2 text-base text-muted-foreground">It is empty. Press Add on a product and it shows here.</p>
        </aside>
      ) : (
        <>
          <section id="basket" className="scroll-mt-4 space-y-5 rounded-2xl border bg-card p-5 md:p-7 xl:sticky xl:top-0">
            <h2 className="text-xl font-semibold tracking-tight">Your basket</h2>
            <ul className="divide-y">
              {basket.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0">
                  {p.image_url && (
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-accent">
                      <Image src={p.image_url} alt={p.name} fill className="object-cover" sizes="56px" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1"><p className="text-base font-medium">{p.name}</p><p className="text-sm text-muted-foreground">{p.pack} · {kes(p.price * cart[p.id])}</p></div>
                  {stepper(p)}
                </li>
              ))}
            </ul>
            <fieldset className="space-y-3">
              <legend className="text-base font-semibold">How do you want to get it?</legend>
              {[[false, 'Pick up at Sharp Center, Muthaiga'], [true, 'Deliver to me (we agree the delivery fee with you)']].map(([v, label]) => (
                <label key={String(v)} className="flex min-h-11 items-center gap-3 text-base">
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
            <div className="flex items-center justify-between border-t pt-4 font-semibold"><span>Total</span><span className="text-2xl tabular-nums tracking-tight">{kes(total)}</span></div>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</p>}
            <Button type="button" onClick={order} disabled={pending} className="h-13 w-full rounded-xl bg-primary text-base font-semibold text-primary-foreground hover:bg-[#83C957]">
              {pending && <Loader2 className="size-4 animate-spin" />} {pending ? 'Placing order\u2026' : 'Order and pay with M-Pesa'}
            </Button>
          </section>
          <a href="#basket" className="sticky bottom-0 flex h-12 items-center justify-between rounded-xl bg-sidebar px-5 text-sm font-medium text-white shadow-lg xl:hidden">
            <span className="flex items-center gap-2"><ShoppingCart className="size-4" /> {count} in basket</span><span className="tabular-nums">{kes(total)}</span>
          </a>
        </>
      )}
    </div>
  )
}
