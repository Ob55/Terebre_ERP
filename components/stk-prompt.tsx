'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw, Smartphone } from 'lucide-react'
import { checkStkStatus, sendStkPrompt } from '@/app/(app)/payments/stk-actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'
import { StatusBadge } from '@/components/status-badge'
import { money, dateTime } from '@/lib/format'
import { displayPhone } from '@/lib/phone'

export type Prompt = {
  id: string; phone: string; amount: number; status: string; result_desc: string | null
  mpesa_receipt: string | null; created_at: string
}

const WATCH_MS = 2 * 60_000

// "Send M-Pesa prompt" for an invoice (its balance) or a customer (an amount up to what they owe),
// plus the recent prompts. While one is waiting, the page refreshes every 5 s for up to 2 minutes.
export function StkPrompt({ invoiceId, customerId, phone, owed, prompts }: {
  invoiceId?: string; customerId?: string; phone: string; owed: number; prompts: Prompt[]
}) {
  const router = useRouter()
  const [state, action, pending] = useFormAction(sendStkPrompt)
  useEffect(() => {
    // Each refresh brings new props and restarts this; it stops once no prompt is still waiting
    // (or every waiting one is older than 2 minutes: then use "Check status").
    const waiting = prompts.some((p) => p.status === 'sent' && Date.now() - new Date(p.created_at).getTime() < WATCH_MS)
    if (!waiting) return
    const t = setTimeout(() => router.refresh(), 5000)
    return () => clearTimeout(t)
  }, [prompts, state, router])

  const amount = Math.ceil(owed)
  return (
    <div className="space-y-3">
      {(!invoiceId || amount >= 1) && <form onSubmit={action} className="flex flex-wrap items-end gap-3">
        {invoiceId && <input type="hidden" name="invoice_id" value={invoiceId} />}
        {customerId && <input type="hidden" name="customer_id" value={customerId} />}
        <div className="space-y-1.5">
          <Label htmlFor="stk_phone">Phone to prompt</Label>
          <Input id="stk_phone" name="phone" type="tel" placeholder="07XX XXX XXX" title={`Empty = the customer's phone (${displayPhone(phone)})`} className="w-44" />
        </div>
        {customerId && (
          <div className="space-y-1.5">
            <Label htmlFor="stk_amount">Amount (KES)</Label>
            <Input id="stk_amount" name="amount" type="number" min="1" step="1" defaultValue={amount > 0 ? amount : ''} className="w-36" required />
          </div>
        )}
        <Button type="submit" variant="outline" disabled={pending}>
          <Smartphone /> {pending ? 'Sending…' : invoiceId ? `Send M-Pesa prompt (${money(amount)})` : 'Send M-Pesa prompt'}
        </Button>
        <FormMessage state={state} />
      </form>}
      {customerId && <p className="text-xs text-muted-foreground">The money goes to their oldest unpaid invoices first; anything extra is kept as credit.</p>}
      {prompts.length > 0 && (
        <ul className="space-y-1.5 text-xs text-muted-foreground">
          {prompts.map((p) => <PromptRow key={p.id} p={p} />)}
        </ul>
      )}
    </div>
  )
}

function PromptRow({ p }: { p: Prompt }) {
  const [state, action, pending] = useFormAction(checkStkStatus)
  return (
    <li className="flex flex-wrap items-center gap-2">
      <span>M-Pesa prompt {dateTime(p.created_at)} to {displayPhone(p.phone)} for {money(p.amount)}:</span>
      <StatusBadge status={p.status} />
      {p.mpesa_receipt && <span className="font-medium text-foreground">{p.mpesa_receipt}</span>}
      {p.result_desc && p.status !== 'success' && <span>({p.result_desc})</span>}
      {p.status === 'sent' && (
        <form onSubmit={action} className="inline-flex items-center gap-2">
          <input type="hidden" name="stk_id" value={p.id} />
          <Button type="submit" size="sm" variant="ghost" className="h-6 px-2" disabled={pending}>
            <RefreshCw className={pending ? 'animate-spin' : ''} /> Check status
          </Button>
          <FormMessage state={state} />
        </form>
      )}
    </li>
  )
}
