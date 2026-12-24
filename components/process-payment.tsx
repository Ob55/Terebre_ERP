'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Banknote, CheckCircle2, Loader2, Plus, Smartphone, Trash2, Wallet } from 'lucide-react'
import { findCustomer, paybillNumber, processSale, saleProducts, type SaleProduct, type SaleState } from '@/app/(app)/payments/process-actions'
import { orderForPayment, type OrderForPayment } from '@/app/(app)/payments/stk-actions'
import { OrderSummary, PromptPay, Waiting } from '@/app/(app)/payments/take-payment'
import { RecordPaymentForm } from '@/app/(app)/payments/record-form'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'

// "Process payment" button: opens the payment popup in place (no page change).
// Without invoiceId: a new sale (customer, products, quantities → total) paid now.
// With invoiceId: pay what is still owed on that invoice.
export function ProcessPaymentButton({ invoiceId, isAdmin = false, className, label = 'Process payment', variant }: {
  invoiceId?: string; isAdmin?: boolean; className?: string; label?: string; variant?: React.ComponentProps<typeof Button>['variant']
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [run, setRun] = useState(0)   // fresh form each time it opens
  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => { setRun((n) => n + 1); setOpen(true) }}>
        <Wallet /> {label}
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) router.refresh() }}>
        <DialogContent className="max-h-[90dvh] gap-3 overflow-y-auto p-6 sm:max-w-3xl">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg">Process payment</DialogTitle>
            <DialogDescription>
              {invoiceId ? 'Pay what is still owed on this invoice.' : 'Choose the products and quantities; the total is worked out. Then take the payment by M-Pesa' + (isAdmin ? ' or in cash.' : '.')}
            </DialogDescription>
          </DialogHeader>
          {open && (invoiceId ? <InvoicePayment key={run} invoiceId={invoiceId} isAdmin={isAdmin} /> : <SaleForm key={run} isAdmin={isAdmin} />)}
        </DialogContent>
      </Dialog>
    </>
  )
}

type Line = { key: number; product_id: string; qty: string }
let seq = 0
const blank = (): Line => ({ key: ++seq, product_id: '', qty: '1' })

export function SaleForm({ isAdmin = false }: { isAdmin?: boolean }) {
  const [products, setProducts] = useState<SaleProduct[] | null>(null)
  useEffect(() => { saleProducts().then(setProducts) }, [])
  const [lines, setLines] = useState<Line[]>(() => [blank()])
  const [method, setMethod] = useState<'prompt' | 'code' | 'cash'>('prompt')
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [found, setFound] = useState<string | null>(null)
  // Name/email filled from an existing customer (so typing a different phone can replace them).
  const auto = useRef({ name: '', email: '' })
  useEffect(() => {
    const t = setTimeout(() => {
      findCustomer(phone).then((c) => {
        setFound(c ? `${c.full_name} · ${c.customer_no}` : null)
        if (!c) return
        setName((n) => (!n.trim() || n === auto.current.name ? c.full_name : n))
        setEmail((e) => (!e.trim() || e === auto.current.email ? c.email ?? '' : e))
        auto.current = { name: c.full_name, email: c.email ?? '' }
      })
    }, 350)
    return () => clearTimeout(t)
  }, [phone])
  const [state, action, pending] = useFormAction<SaleState>(processSale)

  const byId = new Map((products ?? []).map((p) => [p.id, p]))
  const lineTotal = (l: Line) => (byId.get(l.product_id)?.price ?? 0) * (Number(l.qty) > 0 ? Number(l.qty) : 0)
  const total = lines.reduce((s, l) => s + lineTotal(l), 0)
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  // Once the sale is saved, show its outcome instead of the form (sending it again would sell twice).
  if (state?.invoiceId) return <SaleOutcome state={state} />

  return (
    <form onSubmit={action} className="space-y-5">
      <input type="hidden" name="lines" value={JSON.stringify(lines.map((l) => ({ product_id: l.product_id, qty: l.qty })))} />
      <input type="hidden" name="method" value={method} />

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="ps_phone">Phone</Label>
          <Input id="ps_phone" name="phone" type="tel" required autoFocus placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {found && <p className="text-xs text-green-700">Existing customer: {found}</p>}</div>
        {method === 'code' ? <div className="space-y-1.5"><Label>Customer name</Label><p className="text-sm leading-9 text-muted-foreground">Taken from the M-Pesa payment</p></div>
        : <div className="space-y-1.5"><Label htmlFor="ps_name">Customer name</Label>
          <Input id="ps_name" name="full_name" required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} /></div>}
        <div className="space-y-1.5"><Label htmlFor="ps_email">Email for the receipt (optional)</Label>
          <Input id="ps_email" name="email" type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      </section>

      <section className="space-y-2">
        <Label>Products</Label>
        {products === null ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading products…</p>
        ) : (
          <div className="overflow-hidden rounded-2xl neu-inset">
            {lines.map((l) => {
              const p = byId.get(l.product_id)
              return (
                <div key={l.key} className="grid grid-cols-12 items-center gap-2 border-b p-3 last:border-0">
                  <select aria-label="Product" required value={l.product_id} onChange={(e) => set(l.key, { product_id: e.target.value })}
                          className={cn(selectClass, 'col-span-12 sm:col-span-7')}>
                    <option value="">Choose a product…</option>
                    {products.map((pr) => (
                      <option key={pr.id} value={pr.id} disabled={pr.stock && pr.available <= 0}>
                        {pr.label} · {money(pr.price)}{pr.stock ? ` · ${pr.available.toLocaleString()} in stock` : ''}
                      </option>
                    ))}
                  </select>
                  <Input aria-label="Quantity" type="number" min="1" step="1" required value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value })}
                         className="col-span-4 sm:col-span-2" max={p?.stock ? p.available : undefined} />
                  <span className="col-span-6 text-right text-sm tabular-nums sm:col-span-2">{money(lineTotal(l))}</span>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove product" className="col-span-2 justify-self-end sm:col-span-1"
                          disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 /></Button>
                </div>
              )
            })}
            <div className="flex items-center justify-between bg-muted/40 px-3 py-2.5">
              <Button type="button" variant="ghost" size="sm" onClick={() => setLines((ls) => [...ls, blank()])}><Plus /> Add product</Button>
              <span className="text-base font-semibold">Total <span className="tabular-nums">{money(total)}</span></span>
            </div>
          </div>
        )}
        {products?.length === 0 && <p className="text-sm text-muted-foreground">No products yet. Add them under Products.</p>}
      </section>

      <section className="space-y-3">
        <Label>How is the customer paying?</Label>
        <div className={cn('grid gap-2', isAdmin ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
          {([['prompt', 'M-Pesa prompt to their phone', 'They get a PIN request now'], ['code', 'Already paid to the paybill', 'Enter the M-Pesa code from their message'],
            ...(isAdmin ? [['cash', 'Cash', 'They paid in notes and coins'] as const] : [])] as const).map(([m, title, hint]) => (
            <button key={m} type="button" onClick={() => setMethod(m)}
              className={cn('rounded-xl border p-3 text-left transition-colors', method === m ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted')}>
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-muted-foreground">{hint}</p>
            </button>
          ))}
        </div>
        {method === 'prompt' ? (
          <div className="space-y-1.5 sm:w-1/2">
            <Label htmlFor="ps_prompt">M-Pesa number to prompt</Label>
            <Input id="ps_prompt" name="prompt_phone" type="tel" placeholder="07XX XXX XXX" />
            <p className="text-xs text-muted-foreground">Leave empty to use the customer’s phone.</p>
          </div>
        ) : method === 'cash' ? (
          <div className="space-y-1.5 sm:w-1/2">
            <p className="text-xs text-muted-foreground">Count the {money(total)} before you save. The system creates the receipt number.</p>
          </div>
        ) : (
          <div className="space-y-1.5 sm:w-1/2">
            <Label htmlFor="ps_code">M-Pesa code</Label>
            <Input id="ps_code" name="mpesa_code" required pattern="[A-Za-z0-9]{10}" maxLength={10} placeholder="e.g. TLXXXXXXXX" className="uppercase"
                   title="10 letters and digits from the M-Pesa message" />
            <PaybillHint amount={total} />
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t pt-4">
        <Button type="submit" disabled={pending || !products?.length || total <= 0}>
          {method === 'prompt' ? <Smartphone /> : method === 'cash' ? <Banknote /> : <CheckCircle2 />}
          {pending ? 'Working…' : method === 'prompt' ? `Send M-Pesa prompt · ${money(total)}` : `${method === 'cash' ? 'Record cash' : 'Record payment'} · ${money(total)}`}
        </Button>
        {state?.error && <FormMessage state={state} />}
      </div>
      <p className="text-xs text-muted-foreground">Saving creates the sale and its invoice and takes the products out of stock. The receipt goes to the customer by SMS, and by email if given.</p>
    </form>
  )
}

function PaybillHint({ amount }: { amount: number }) {
  const [no, setNo] = useState<string | null>(null)
  useEffect(() => { paybillNumber().then(setNo) }, [])
  if (!no) return null
  return <p className="text-xs text-muted-foreground">Paybill <strong className="text-foreground">{no}</strong> · Account: the customer’s name · {money(amount)}. Each code works once.</p>
}

function SaleOutcome({ state }: { state: NonNullable<SaleState> }) {
  const [retry, setRetry] = useState(false)
  const links = (
    <div className="flex flex-wrap gap-4 text-sm">
      {state.soId && <Link href={`/sales-orders/${state.soId}`} className="font-medium underline">View the sale</Link>}
      {state.paymentId && <Link href={`/payments/${state.paymentId}`} className="font-medium underline">View the payment</Link>}
    </div>
  )
  if (state.kind === 'paid') return (
    <div className="space-y-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm">
      <p className="flex items-center gap-2 text-base font-semibold text-green-800"><CheckCircle2 className="size-5" /> Paid {money(state.total ?? 0)}</p>
      {state.receiptNo && <p className="text-green-900">Receipt number <strong>{state.receiptNo}</strong></p>}
      <p className="text-green-900">The sale is recorded, the stock is updated and the customer has been sent a receipt.</p>
      {links}
    </div>
  )
  if (state.stkId && !retry) return <div className="space-y-3"><Waiting stkId={state.stkId} onRetry={() => setRetry(true)} />{links}</div>
  return (
    <div className="space-y-4">
      {state.error && !retry && <p className="text-sm text-destructive">{state.error}</p>}
      <InvoicePrompt invoiceId={state.invoiceId!} />
      {links}
    </div>
  )
}

// Send (another) prompt for what is owed on an invoice.
function InvoicePrompt({ invoiceId }: { invoiceId: string }) {
  const [order, setOrder] = useState<OrderForPayment | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { orderForPayment(invoiceId).then((r) => ('error' in r ? setError(r.error) : setOrder(r))) }, [invoiceId])
  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!order) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
  return <PromptPay order={order} />
}

// Paying an existing invoice (from its page): what was bought, then prompt, code or cash.
function InvoicePayment({ invoiceId, isAdmin }: { invoiceId: string; isAdmin: boolean }) {
  const [order, setOrder] = useState<OrderForPayment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, start] = useTransition()
  const [mode, setMode] = useState<'prompt' | 'code' | 'cash'>('prompt')
  useEffect(() => {
    start(async () => { const r = await orderForPayment(invoiceId); if ('error' in r) setError(r.error); else setOrder(r) })
  }, [invoiceId])
  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (loading || !order) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
  return (
    <div className="space-y-5">
      <OrderSummary order={order} />
      <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
        {([['prompt', 'M-Pesa prompt'], ['code', 'Already paid · enter code'], ...(isAdmin ? [['cash', 'Cash'] as const] : [])] as const).map(([m, l]) => (
          <button key={m} type="button" onClick={() => setMode(m)}
            className={cn('rounded-md px-3 py-1.5 font-medium', mode === m ? 'bg-background neu-raised' : 'text-muted-foreground hover:text-foreground')}>{l}</button>
        ))}
      </div>
      {mode === 'code' && <PaybillHint amount={order.balance} />}
      {mode === 'prompt' ? <PromptPay order={order} /> : (
        <RecordPaymentForm email={order.email} key={mode} cash={mode === 'cash'} isAdmin={isAdmin} hideInvoice defaultInvoice={order.invoiceId}
          invoices={[{ id: order.invoiceId, invoice_no: order.invoiceNo, customer: order.customer, balance: order.balance }]} />
      )}
    </div>
  )
}
