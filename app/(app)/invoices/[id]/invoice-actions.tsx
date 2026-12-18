'use client'

import { useState } from 'react'
import { Ban, FileDown, ReceiptText, Send, ShieldAlert, Smartphone } from 'lucide-react'
import { issueCreditNote, overrideStatus, resendInvoice, sendStkPrompt, voidInvoice } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'
import { money } from '@/lib/format'

export function SendButton({ invoiceId, sent }: { invoiceId: string; sent: boolean }) {
  const [state, action, pending] = useFormAction(resendInvoice)
  return (
    <form onSubmit={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="invoice_id" value={invoiceId} />
      <Button type="submit" disabled={pending}><Send /> {pending ? 'Sending…' : sent ? 'Resend to customer' : 'Send to customer'}</Button>
      <a href={`/api/invoices/${invoiceId}/pdf`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}><FileDown /> PDF</a>
      <FormMessage state={state} />
    </form>
  )
}

type Panel = 'none' | 'void' | 'credit' | 'override'

// Admin corrections. SOP: wrong item or price before payment → void; after payment → credit note.
export function AdminActions({ invoiceId, status, balance, paid, creditable, overridden }: {
  invoiceId: string; status: string; balance: number; paid: number; creditable: number; overridden: boolean
}) {
  const [panel, setPanel] = useState<Panel>('none')
  const [vState, vAction, vPending] = useFormAction(voidInvoice)
  const [cState, cAction, cPending] = useFormAction(issueCreditNote, { resetOnOk: true })
  const [oState, oAction, oPending] = useFormAction(overrideStatus)
  if (status === 'void') return null
  const toggle = (p: Panel) => setPanel(panel === p ? 'none' : p)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => toggle('void')} disabled={paid > 0} title={paid > 0 ? 'Has payments applied: use a credit note' : undefined}><Ban /> Void</Button>
        <Button variant="outline" onClick={() => toggle('credit')} disabled={creditable <= 0}><ReceiptText /> Credit note</Button>
        <Button variant="outline" onClick={() => toggle('override')}><ShieldAlert /> Override status</Button>
      </div>

      {panel === 'void' && (
        <form onSubmit={vAction} className="space-y-3 rounded-lg border border-destructive/40 p-4">
          <input type="hidden" name="invoice_id" value={invoiceId} />
          <p className="text-sm">Voiding cancels the order and releases reserved stock. The invoice number is never reused. Raise a new order afterwards if needed.</p>
          <div className="space-y-1.5"><Label htmlFor="void_reason">Reason</Label><Input id="void_reason" name="reason" required /></div>
          <div className="flex items-center gap-3">
            <Button type="submit" variant="destructive" disabled={vPending}>{vPending ? 'Voiding…' : 'Void invoice'}</Button>
            <FormMessage state={vState} />
          </div>
        </form>
      )}

      {panel === 'credit' && (
        <form onSubmit={cAction} className="space-y-3 rounded-lg border p-4">
          <input type="hidden" name="invoice_id" value={invoiceId} />
          <p className="text-sm">
            For returns or price corrections, up to {money(creditable)}.
            {creditable > balance && ` Anything above the open balance of ${money(balance)} comes off what was paid and is kept as the customer's credit for their next invoice.`}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="cn_amount">Amount (KES)</Label><Input id="cn_amount" name="amount" type="number" step="0.01" min="0.01" max={creditable} required /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="cn_reason">Reason</Label><Input id="cn_reason" name="reason" required /></div>
          </div>
          <ManualEntryFields isAdmin dateLabel="Credit note date" />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={cPending}>{cPending ? 'Issuing…' : 'Issue credit note'}</Button>
            <FormMessage state={cState} />
          </div>
        </form>
      )}

      {panel === 'override' && (
        <form onSubmit={oAction} className="space-y-3 rounded-lg border p-4">
          <input type="hidden" name="invoice_id" value={invoiceId} />
          <p className="text-sm">Sets the status by hand. It stays until cleared, even when payments arrive.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ov_status">Status</Label>
              <select id="ov_status" name="status" className={selectClass} defaultValue="paid">
                <option value="unpaid">Unpaid</option><option value="part_paid">Part paid</option>
                <option value="paid">Paid</option><option value="overdue">Overdue</option>
                {overridden && <option value="clear">Clear override</option>}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="ov_reason">Reason</Label><Input id="ov_reason" name="reason" /></div>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={oPending}>{oPending ? 'Saving…' : 'Apply'}</Button>
            <FormMessage state={oState} />
          </div>
        </form>
      )}
    </div>
  )
}

export function StkForm({ invoiceId, phone, balance }: { invoiceId: string; phone: string; balance: number }) {
  const [state, action, pending] = useFormAction(sendStkPrompt)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="invoice_id" value={invoiceId} />
      <div className="space-y-1.5">
        <Label htmlFor="stk_phone">Phone to prompt</Label>
        <Input id="stk_phone" name="phone" type="tel" defaultValue={phone.replace(/^254/, '0')} className="w-44" required />
      </div>
      <Button type="submit" variant="outline" disabled={pending || balance < 1}><Smartphone /> {pending ? 'Sending…' : `Send M-Pesa prompt (${money(Math.ceil(balance))})`}</Button>
      <FormMessage state={state} />
    </form>
  )
}
