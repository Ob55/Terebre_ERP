'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Loader2, Smartphone } from 'lucide-react'
import { field, panel, primaryBtn } from '@/components/portal'
import type { PayState } from '@/lib/mpesa/portal'
import { checkPayment, payNow } from './actions'

const kes = (n: number) => 'Ksh ' + n.toLocaleString('en-KE')
const WHY: Record<NonNullable<PayState['reason']>, string> = {
  insufficient_funds: 'There was not enough money in the M-Pesa account.',
  wrong_pin: 'The M-Pesa PIN was wrong.',
  timeout: 'The prompt was not answered in time, or the phone was off.',
  you_cancelled: 'The prompt was cancelled on the phone.',
}

/** Confirm the number, press Pay, enter the PIN on the phone: the page then shows Paid by itself. */
export function MpesaPay({ invoiceId, first, phone: onFile, paidNote, onPaid }: { invoiceId: string; first: PayState; phone: string; paidNote: string; onPaid?: () => void }) {
  const router = useRouter()
  const [now, setNow] = useState(first)
  const [phone, setPhone] = useState(onFile)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const waiting = now.state === 'waiting'

  useEffect(() => {
    if (!waiting) return
    let stop = false
    const timer = setInterval(async () => {
      const next = await checkPayment(invoiceId).catch(() => null)   // no network for a moment: try again next time
      if (stop || !next) return
      setNow(next)
      if (next.state === 'paid') { router.refresh(); onPaid?.() }
    }, 3000)
    return () => { stop = true; clearInterval(timer) }
  }, [waiting, invoiceId, router, onPaid])

  const pay = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      setError(null)
      const r = await payNow(invoiceId, phone).catch(() => ({ error: 'No connection. Check your internet and try again.' }))
      const next = await checkPayment(invoiceId).catch(() => null)
      if (next) setNow(next)
      if (r.error && next?.state !== 'paid') setError(r.error)
      if (next?.state === 'paid') { router.refresh(); onPaid?.() }
    })
  }

  if (now.state === 'paid') return (
    <section role="status" className={`${panel} flex items-start gap-4`}>
      <CheckCircle2 className="size-8 shrink-0 text-[#4A8C2A]" />
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Payment received</h2>
        <p className="mt-1 text-base text-muted-foreground">{now.receipt && <>M-Pesa code <strong className="text-foreground">{now.receipt}</strong>. </>}{paidNote}</p>
      </div>
    </section>
  )
  if (now.state === 'cancelled') return <section className={`${panel} text-base`}>This was cancelled, so there is nothing to pay. If you already paid, call us on +254 726 535597.</section>
  if (waiting) return (
    <section role="status" className={`${panel} flex items-start gap-4`}>
      <Smartphone className="size-8 shrink-0 text-[#4A8C2A]" />
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Check your phone</h2>
        <p className="mt-1 text-base text-muted-foreground">Enter your M-Pesa PIN to pay <strong className="text-foreground">{kes(Math.ceil(now.owed))}</strong> to Terebra. This page changes by itself when you have paid.</p>
        <p className="mt-4 inline-flex items-center gap-2 text-base"><Loader2 className="size-5 animate-spin text-[#4A8C2A]" /> Waiting for M-Pesa</p>
      </div>
    </section>
  )
  return (
    <form onSubmit={pay} className={`${panel} space-y-5`}>
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Pay with M-Pesa</h2>
        <p className="mt-1 text-base text-muted-foreground">We send a request to your phone. You only enter your PIN.</p>
      </div>
      {now.state === 'failed' && !error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-900">Not paid. {now.reason ? WHY[now.reason] : 'M-Pesa did not complete it.'} You can try again.</p>}
      <div>
        <label htmlFor="mpesa-phone" className="mb-2 block text-base font-medium">M-Pesa phone number</label>
        <input id="mpesa-phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" className={`${field} md:max-w-sm`} />
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">{error}</p>}
      <button type="submit" disabled={pending} className={`${primaryBtn} w-full md:w-auto`}>
        {pending && <Loader2 className="size-5 animate-spin" />}{pending ? 'Sending to your phone' : `Pay ${kes(Math.ceil(now.owed))}`}
      </button>
    </form>
  )
}
