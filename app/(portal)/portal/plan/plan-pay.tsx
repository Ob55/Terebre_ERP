'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Leaf, Loader2 } from 'lucide-react'
import { field, panel, primaryBtn, textLink } from '@/components/portal'
import { money } from '@/lib/format'
import { placeOrder } from '../shop/actions'

type Item = { id: string; name: string; dose: string; days: number | null; instructions: string | null; price: number | null; available: number; image: string | null }

// One screen: the plan, the price, a Pay button.
export function PlanPay({ items, location, blocked, again, unpaid }: { items: Item[]; location: string; blocked: boolean; again: boolean; unpaid: { href: string; no: string; total: number } | null }) {
  const router = useRouter()
  const [delivery, setDelivery] = useState(true)
  const [address, setAddress] = useState(location)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const key = useRef<string | null>(null)                  // one order, however many times the button is pressed
  const ready = items.filter((i) => i.price !== null && i.available > 0), total = ready.reduce((s, i) => s + i.price!, 0)
  const change = (f: () => void) => { key.current = null; setError(null); f() }

  const pay = () => start(async () => {
    setError(null)
    key.current ??= crypto.randomUUID()
    const r = await placeOrder({ key: key.current, delivery, address, items: ready.map((i) => ({ product_id: i.id, qty: 1 })) }).catch(() => ({ error: 'No connection. Check your internet and try again.' }))
    if ('error' in r) setError(r.error)
    else router.push(`/portal/shop/${r.key}`)
  })

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
      <ul className="divide-y rounded-2xl border bg-card">
        {items.map((i) => (
          <li key={i.id} className="flex gap-4 p-5 md:gap-6 md:p-7">
            <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-accent md:size-28">{i.image ? <Image src={i.image} alt="" fill sizes="112px" className="object-contain" /> : <Leaf className="size-7 text-[#4A8C2A]" />}</div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 className="text-lg font-semibold md:text-xl">{i.name}</h2>{i.price !== null && <p className="text-lg font-semibold tabular-nums">{money(i.price)}</p>}</div>
              <p className="mt-1.5 text-base">{i.dose}{i.days && `, for ${i.days} ${i.days === 1 ? 'day' : 'days'}`}</p>
              {i.instructions && <p className="mt-1 break-words text-base text-muted-foreground">{i.instructions}</p>}
              {(i.price === null || i.available <= 0) && <p className="mt-2 text-base font-medium text-amber-900">Out of stock now. Call us on +254 726 535597.</p>}
            </div>
          </li>
        ))}
      </ul>

      <section className={`${panel} space-y-5`}>
        {unpaid ? (
          <>
            <p className="text-base text-muted-foreground">Order {unpaid.no} is waiting for payment.</p>
            <p className="text-4xl font-semibold tabular-nums tracking-tight">{money(unpaid.total)}</p>
            {!blocked && <Link href={unpaid.href} className={`${primaryBtn} w-full`}>Pay with M-Pesa</Link>}
          </>
        ) : (
          <>
            <div><p className="text-base text-muted-foreground">{again ? 'Order again' : 'Your plan costs'}</p><p className="text-4xl font-semibold tabular-nums tracking-tight">{money(total)}</p></div>
            <fieldset className="space-y-1">
              <legend className="mb-1 text-base font-semibold">How do you want to get it?</legend>
              {([[true, 'Deliver to me'], [false, 'I will pick it up at Sharp Center, Muthaiga']] as const).map(([value, text]) => (
                <label key={text} className="flex min-h-11 items-center gap-3 text-base"><input type="radio" name="delivery" checked={delivery === value} onChange={() => change(() => setDelivery(value))} className="size-5 shrink-0 accent-[#3F7A22]" />{text}</label>
              ))}
            </fieldset>
            {delivery && (
              <div>
                <label htmlFor="address" className="mb-2 block text-base font-medium">Where should we deliver?</label>
                <input id="address" value={address} maxLength={300} onChange={(e) => change(() => setAddress(e.target.value))} className={field} />
                <p className="mt-2 text-sm text-muted-foreground">Delivery is not in this price. We agree the fee with you before we send it.</p>
              </div>
            )}
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">{error}</p>}
            {!blocked && ready.length > 0 && <button type="button" onClick={pay} disabled={pending} className={`${primaryBtn} w-full`}>{pending && <Loader2 className="size-5 animate-spin" />}{pending ? 'One moment' : `Pay ${money(total)}`}</button>}
            <p className="text-base"><Link href={`/portal/shop?add=${ready.map((i) => i.id).join(',')}`} className={textLink}>Change how many</Link></p>
          </>
        )}
        <p className="border-t pt-4 text-sm leading-relaxed text-muted-foreground">We send it within 48 hours of payment, on working days. You get a refund if it has not been sent yet, or if it arrives damaged or wrong.</p>
      </section>
    </div>
  )
}
