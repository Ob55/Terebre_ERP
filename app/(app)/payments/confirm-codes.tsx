'use client'

import Link from 'next/link'
import { decideCode } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'
import { dateTime, money } from '@/lib/format'
import { displayPhone } from '@/lib/phone'

export type PendingCode = {
  id: string; code: string; payer_name: string; phone: string; amount: number; created_at: string
  sales_orders: { id: string; so_no: string } | null
}

export function ConfirmCodes({ codes, paybill, canDecide }: { codes: PendingCode[]; paybill: string | null; canDecide: boolean }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Website customers who say they paid to Paybill {paybill ?? '(not set in Settings)'}. Find the code, name and amount on the M-Pesa
        statement before you confirm. A code alone is not proof of payment.
      </p>
      {codes.length === 0 && <p className="rounded-2xl p-6 text-sm text-muted-foreground neu-inset">No codes to confirm.</p>}
      {codes.map((c) => <CodeRow key={c.id} c={c} canDecide={canDecide} />)}
    </div>
  )
}

function CodeRow({ c, canDecide }: { c: PendingCode; canDecide: boolean }) {
  const [state, action, pending] = useFormAction(decideCode)
  return (
    <form onSubmit={action} className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border bg-card p-5 text-[15px] md:px-6">
      <input type="hidden" name="id" value={c.id} />
      <div><p className="text-xs text-muted-foreground">M-Pesa code</p><p className="font-mono text-base font-semibold tracking-wide">{c.code}</p></div>
      <div><p className="text-xs text-muted-foreground">Amount</p><p className="text-base font-semibold tabular-nums">{money(c.amount)}</p></div>
      <div><p className="text-xs text-muted-foreground">Client</p>{c.payer_name === 'M-Pesa customer' && canDecide
        ? <Input name="payer_name" aria-label="Name on the M-Pesa statement" placeholder="Name on statement" className="h-8 w-44" />
        : <p className="font-medium">{c.payer_name}</p>}<p className="text-xs text-muted-foreground">{displayPhone(c.phone)}</p></div>
      <div><p className="text-xs text-muted-foreground">Order</p>{c.sales_orders && <Link href={`/sales-orders/${c.sales_orders.id}`} className="font-medium underline">{c.sales_orders.so_no}</Link>}
        <p className="text-xs text-muted-foreground">{dateTime(c.created_at)}</p></div>
      {canDecide && (
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button type="submit" name="decision" value="confirm" disabled={pending}>{pending ? 'Saving…' : 'Money received'}</Button>
          <Button type="submit" name="decision" value="reject" variant="outline" disabled={pending}
                  onClick={(e) => { if (!window.confirm(`Reject ${c.code}? The customer will be told we could not find it.`)) e.preventDefault() }}>Not found</Button>
        </div>
      )}
      <FormMessage state={state} />
    </form>
  )
}
