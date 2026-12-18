'use client'

import { useActionState, useState } from 'react'
import { recordSupplierPayment, setSupplierInvoiceStatus } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'

export function ApproveDispute({ id, canApprove, canDispute }: { id: string; canApprove: boolean; canDispute: boolean }) {
  const [state, action, pending] = useActionState(setSupplierInvoiceStatus, null)
  const [disputing, setDisputing] = useState(false)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {canApprove && (
          <form action={action}>
            <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="approved" />
            <Button type="submit" disabled={pending}>Approve for payment</Button>
          </form>
        )}
        {canDispute && !disputing && <Button type="button" variant="outline" onClick={() => setDisputing(true)}>Dispute</Button>}
      </div>
      {disputing && (
        <form action={action} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="disputed" />
          <Input name="reason" required placeholder="What is wrong (quantity, price, quality)?" className="max-w-md" autoFocus />
          <Button type="submit" variant="destructive" disabled={pending}>Dispute invoice</Button>
          <Button type="button" variant="ghost" onClick={() => setDisputing(false)}>Cancel</Button>
        </form>
      )}
      <FormMessage state={state} />
    </div>
  )
}

export function SupplierPaymentForm({ id, balance, isAdmin }: { id: string; balance: number; isAdmin: boolean }) {
  const [state, action, pending] = useFormAction(recordSupplierPayment, { resetOnOk: true })
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  return (
    <form onSubmit={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-1.5"><Label htmlFor="amount">Amount</Label><Input id="amount" name="amount" type="number" min="1" max={balance} step="0.01" defaultValue={balance} required /></div>
        <div className="space-y-1.5"><Label htmlFor="method">Method</Label>
          <select id="method" name="method" className={selectClass} defaultValue="bank">
            <option value="bank">Bank transfer</option><option value="mpesa">M-Pesa</option><option value="cheque">Cheque</option><option value="other">Other</option>
          </select></div>
        <div className="space-y-1.5"><Label htmlFor="reference">Reference</Label><Input id="reference" name="reference" required /></div>
        <div className="space-y-1.5"><Label htmlFor="paid_at">Paid on</Label><Input id="paid_at" name="paid_at" type="date" max={today} defaultValue={today} /></div>
      </div>
      <ManualEntryFields isAdmin={isAdmin} dateLabel="Booking date" />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Record payment'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
