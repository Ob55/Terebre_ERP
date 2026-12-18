'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { CheckCircle2, Loader2, RefreshCw, Smartphone, XCircle } from 'lucide-react'
import { orderForPayment, sendStkPrompt, stkProgress, type OrderForPayment, type StkProgress } from './stk-actions'
import { RecordPaymentForm } from './record-form'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { cn } from '@/lib/utils'

export type OpenOrder = { id: string; label: string; invoice_no: string; customer: string; balance: number }

const POLL_MS = 3000
const ASK_AFTER_MS = 20_000   // then also ask Safaricom directly (callback may not reach localhost)
const GIVE_UP_MS = 3 * 60_000

// Process payment for an order: pick the order, see what was bought and what is owed,
// then prompt the customer's phone (M-Pesa paybill STK push) or enter a code for money already paid.
export function TakePayment({ orders, isAdmin, defaultInvoice }: { orders: OpenOrder[]; isAdmin: boolean; defaultInvoice?: string }) {
  const [invoiceId, setInvoiceId] = useState(defaultInvoice && orders.some((o) => o.id === defaultInvoice) ? defaultInvoice : '')
  const [order, setOrder] = useState<OrderForPayment | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, startLoading] = useTransition()
  const [mode, setMode] = useState<'prompt' | 'code'>('prompt')

  useEffect(() => {
    if (!invoiceId) return
    startLoading(async () => {
      const r = await orderForPayment(invoiceId)
      if ('error' in r) { setLoadError(r.error); setOrder(null) } else { setLoadError(null); setOrder(r) }
    })
  }, [invoiceId])

  const shown = invoiceId ? order : null
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="order">Order</Label>
        <select id="order" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} className={selectClass}>
          <option value="">{orders.length ? 'Choose the order being paid…' : 'No orders are waiting for payment'}</option>
          {orders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        {loadError && <p className="text-sm text-destructive">{loadError}</p>}
      </div>

      {invoiceId && (loading && !shown ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading the order…</p>
      ) : shown && <OrderSummary order={shown} />)}

      <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
        {([['prompt', 'Pay now · M-Pesa prompt'], ['code', 'Already paid · enter code']] as const).map(([m, label]) => (
          <button key={m} type="button" onClick={() => setMode(m)}
            className={cn('rounded-md px-3 py-1.5 font-medium transition-colors', mode === m ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            {label}
          </button>
        ))}
      </div>

      {mode === 'prompt' ? (
        shown ? <PromptPay key={shown.invoiceId} order={shown} />
          : <p className="text-sm text-muted-foreground">Choose the order first: the prompt asks for what is still owed on it.</p>
      ) : (
        <RecordPaymentForm isAdmin={isAdmin} key={invoiceId}
          invoices={orders.map((o) => ({ id: o.id, invoice_no: o.invoice_no, customer: o.customer, balance: o.balance }))}
          defaultInvoice={invoiceId || undefined} hideInvoice={!!invoiceId} />
      )}
    </div>
  )
}

function OrderSummary({ order }: { order: OrderForPayment }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex flex-wrap items-baseline justify-between gap-2 bg-muted/50 px-4 py-2.5 text-sm">
        <span className="font-medium">{order.customer}</span>
        <span className="text-muted-foreground">{[order.soNo, order.invoiceNo].filter(Boolean).join(' · ')}</span>
      </div>
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">
            <th className="px-4 py-2 text-left font-medium">Product</th>
            <th className="px-4 py-2 text-right font-medium">Qty</th>
            <th className="px-4 py-2 text-right font-medium">Price</th>
            <th className="px-4 py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((l, i) => (
            <tr key={i} className="border-b last:border-0">
              <td className="px-4 py-2">{l.description}</td>
              <td className="px-4 py-2 text-right tabular-nums">{l.qty.toLocaleString()}</td>
              <td className="px-4 py-2 text-right tabular-nums">{money(l.unitPrice)}</td>
              <td className="px-4 py-2 text-right tabular-nums">{money(l.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="space-y-1 border-t bg-muted/30 px-4 py-3 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Order total</dt><dd className="tabular-nums">{money(order.total)}</dd></div>
        {order.paid > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Already paid</dt><dd className="tabular-nums">−{money(order.paid)}</dd></div>}
        <div className="flex justify-between text-base font-semibold"><dt>To pay</dt><dd className="tabular-nums">{money(order.balance)}</dd></div>
      </dl>
    </div>
  )
}

function PromptPay({ order }: { order: OrderForPayment }) {
  const [state, action, pending] = useFormAction(sendStkPrompt)
  // The prompt just sent is watched until "Try again" dismisses it.
  const [dismissed, setDismissed] = useState<string | null>(null)
  const stkId = state?.id && state.id !== dismissed ? state.id : null

  if (stkId) return <Waiting key={stkId} stkId={stkId} onRetry={() => setDismissed(stkId)} />
  const owed = Math.ceil(order.balance)
  if (owed < 1) return <p className="text-sm text-muted-foreground">Nothing is owed on this order.</p>
  return (
    <form onSubmit={action} className="space-y-4">
      <input type="hidden" name="invoice_id" value={order.invoiceId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pp_phone">Customer&apos;s M-Pesa number</Label>
          <Input id="pp_phone" name="phone" type="tel" required defaultValue={displayPhone(order.phone)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pp_amount">Amount (KES)</Label>
          <Input id="pp_amount" name="amount" type="number" min="1" max={owed} step="1" required defaultValue={owed} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pp_email">Email for the receipt (optional)</Label>
          <Input id="pp_email" name="email" type="email" placeholder="customer@example.com" defaultValue={order.email ?? ''} />
          <p className="text-xs text-muted-foreground">Saved to the customer. The receipt also goes by SMS to their phone on file.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}><Smartphone /> {pending ? 'Sending…' : 'Send M-Pesa prompt'}</Button>
        {state?.error && <FormMessage state={state} />}
      </div>
    </form>
  )
}

function Waiting({ stkId, onRetry }: { stkId: string; onRetry: () => void }) {
  const [p, setP] = useState<StkProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [gaveUp, setGaveUp] = useState(false)
  const [polls, setPolls] = useState(0)   // bumps after every check, which schedules the next one
  const started = useRef(0)
  useEffect(() => { started.current = Date.now() }, [])

  const done = !!p && p.status !== 'sent'
  useEffect(() => {
    if (gaveUp || done) return
    const t = setTimeout(async () => {
      const age = Date.now() - started.current
      const r = await stkProgress(stkId, age > ASK_AFTER_MS && polls % 3 === 2)
      if ('error' in r) setError(r.error); else { setError(null); setP(r) }
      if (Date.now() - started.current > GIVE_UP_MS) setGaveUp(true)
      setPolls((n) => n + 1)
    }, POLL_MS)
    return () => clearTimeout(t)
  }, [polls, gaveUp, done, stkId])

  if (p?.status === 'success') return (
    <div className="space-y-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm">
      <p className="flex items-center gap-2 text-base font-semibold text-green-800"><CheckCircle2 className="size-5" /> Paid {money(p.amount)}</p>
      {p.receipt && <p>M-Pesa code <span className="font-mono font-medium">{p.receipt}</span></p>}
      <p className="text-green-900">Recorded against the order. Receipt sent by SMS{p.email ? ` and to ${p.email}` : ''}.</p>
      {p.paymentId && <Link href={`/payments/${p.paymentId}`} className="font-medium underline">View the payment</Link>}
    </div>
  )
  if (p && p.status !== 'sent') return (
    <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm">
      <p className="flex items-center gap-2 text-base font-semibold text-red-800"><XCircle className="size-5" /> Not paid</p>
      <p className="text-red-900">{p.resultDesc ?? (p.status === 'cancelled' ? 'The customer cancelled the prompt.' : 'M-Pesa did not complete the payment.')}</p>
      <Button type="button" variant="outline" onClick={onRetry}><RefreshCw /> Try again</Button>
    </div>
  )
  return (
    <div className="space-y-3 rounded-xl border bg-muted/40 p-4 text-sm">
      <p className="flex items-center gap-2 font-medium">
        {gaveUp ? <Smartphone className="size-4" /> : <Loader2 className="size-4 animate-spin" />}
        {gaveUp ? 'No answer yet from M-Pesa.' : `Waiting for ${p ? displayPhone(p.phone) : 'the customer'} to enter their M-Pesa PIN…`}
      </p>
      <p className="text-muted-foreground">This updates by itself as soon as M-Pesa confirms. You can close this window; the payment is still recorded when it comes in.</p>
      {error && <p className="text-destructive">{error}</p>}
      {gaveUp && (
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => { started.current = Date.now() - ASK_AFTER_MS; setPolls(2); setGaveUp(false) }}><RefreshCw /> Check again</Button>
          <Button type="button" variant="ghost" onClick={onRetry}>Send a new prompt</Button>
        </div>
      )}
    </div>
  )
}
