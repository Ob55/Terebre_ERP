'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { CheckCircle2, Copy, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PortalHead, Split, panel } from '@/components/portal'
import type { PayState } from '@/lib/mpesa/portal'
import { MpesaPay } from '../../pay/mpesa-pay'
import { checkOrder, sendCode } from '../actions'

type Order = NonNullable<Awaited<ReturnType<typeof checkOrder>>>
const kes = (n: number) => 'Ksh ' + n.toLocaleString('en-KE')
const card = panel

function CopyRow({ label, value, copy = value }: { label: string; value: string; copy?: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="break-words text-2xl font-semibold tracking-tight">{value}</dd></div>
      <button type="button" aria-label={`Copy ${label}`} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#3F7A22] ring-1 ring-black/10 hover:bg-muted"
              onClick={() => navigator.clipboard?.writeText(copy).then(() => { setDone(true); setTimeout(() => setDone(false), 1500) }, () => {})}>
        <Copy className="size-4" /> {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

export function Pay({ orderKey, first, paybill, account, prompt }: {
  orderKey: string; first: Order; paybill: string | null; account: string; prompt: { invoiceId: string; first: PayState; phone: string } | null
}) {
  const [order, setOrder] = useState<Order>(first)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const checking = order.state === 'checking'

  useEffect(() => {
    if (!checking) return
    const timer = setInterval(async () => {
      const next = await checkOrder(orderKey).catch(() => null)
      if (next) setOrder(next)
    }, 8000)
    return () => clearInterval(timer)
  }, [checking, orderKey])

  const reload = useCallback(() => { checkOrder(orderKey).then((next) => { if (next) setOrder(next) }, () => {}) }, [orderKey])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      setError(null)
      const r = await sendCode(orderKey, code)
      if (r.error) return setError(r.error)
      const next = await checkOrder(orderKey)
      if (next) setOrder(next)
    })
  }

  return (
    <>
      <PortalHead title={order.state === 'paid' ? 'Paid. Thank you!' : `Pay for order ${order.orderNo}`} />
      <Split>
      <div className="space-y-6">

      {order.state === 'paid' && (
        <section className={`${card} flex items-start gap-3`}>
          <CheckCircle2 className="size-6 shrink-0 text-green-700" />
          <p className="text-base">We got your payment{order.receipt && <> (M-Pesa code <strong>{order.receipt}</strong>)</>}. Your receipt is under <Link href="/portal/receipts" className="font-medium text-[#3F7A22] underline underline-offset-4">Receipts</Link>.</p>
        </section>
      )}
      {order.state === 'expired' && <section className={`${card} text-sm`}>This order was not paid in time, so it was cancelled. <Link href="/portal/shop" className="font-medium text-[#3F7A22] underline underline-offset-4">Order again</Link>. If you already paid, call us on +254 726 535597.</section>}
      {checking && (
        <section role="status" className={`${card} flex items-start gap-3`}>
          <Loader2 className="size-5 shrink-0 animate-spin text-[#3F7A22]" />
          <p className="text-base">We are checking your M-Pesa code. You can leave this page; the order updates by itself.</p>
        </section>
      )}

      {prompt && !['paid', 'expired', 'checking'].includes(order.state) && <MpesaPay invoiceId={prompt.invoiceId} first={prompt.first} phone={prompt.phone} paidNote="Your receipt is on its way by email. We are preparing your order." onPaid={reload} />}

      {!['paid', 'expired', 'checking'].includes(order.state) && (!paybill ? <section className={`${card} text-sm`}>Call us on +254 726 535597 to pay for this order.</section> : (
        <details className="space-y-6" open={order.state.startsWith('code_') || !prompt}>
          <summary className="cursor-pointer text-base font-semibold">Or pay with the Paybill yourself</summary>
          <section className={card}>
            <h2 className="text-xl font-semibold tracking-tight">1. Pay on your phone</h2>
            <p className="mt-1 text-base text-muted-foreground">Open M-Pesa, choose Lipa na M-Pesa, then Pay Bill.</p>
            <dl className="mt-2 divide-y">
              <CopyRow label="Business number" value={paybill} />
              <CopyRow label="Account number (your name)" value={account} />
              <CopyRow label="Amount" value={kes(order.total)} copy={String(order.total)} />
            </dl>
          </section>
          <form onSubmit={submit} className={`${card} space-y-4`}>
            <div>
              <h2 className="text-xl font-semibold tracking-tight">2. Enter the M-Pesa code</h2>
              <p className="mt-1 text-base text-muted-foreground">It is at the start of the M-Pesa message you get after paying.</p>
            </div>
            {order.state === 'code_rejected' && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">We did not find a payment with your last code. Check it and enter it again.</p>}
            {order.state === 'code_not_found' && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">That code has not reached us yet. Check that it is right, or wait a little and send it again.</p>}
            <div className="space-y-2">
              <Label htmlFor="code">M-Pesa code</Label>
              <Input id="code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={14} autoComplete="off" autoCapitalize="characters" placeholder="TLU7XXXXXX" className="h-12 rounded-lg text-lg tracking-widest" />
            </div>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</p>}
            <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-primary px-8 text-base font-semibold text-primary-foreground hover:bg-[#83C957] md:w-auto">
              {pending && <Loader2 className="size-4 animate-spin" />} {pending ? 'Checking…' : 'I have paid'}
            </Button>
          </form>
        </details>
      ))}

      </div>
      <section className={card}>
        <h2 className="text-xl font-semibold tracking-tight">Your order</h2>
        <ul className="mt-2 divide-y text-base">
          {order.items.map((i, n) => <li key={n} className="flex justify-between gap-4 py-2.5"><span>{i.qty} × {i.name}</span><span className="shrink-0 tabular-nums">{kes(i.total)}</span></li>)}
          <li className="flex justify-between gap-4 pt-3 font-semibold"><span>Total</span><span className="tabular-nums">{kes(order.total)}</span></li>
        </ul>
      </section>
      </Split>
    </>
  )
}
