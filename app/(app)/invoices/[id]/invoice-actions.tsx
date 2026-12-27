'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Ban, CheckCircle2, FileDown, ReceiptText, Send, ShieldAlert } from 'lucide-react'
import { issueCreditNote, markAsPaid, overrideStatus, resendInvoice, voidInvoice, type MarkPaidResult } from '../actions'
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

export function MarkAsPaidButton({ invoiceId, balance }: { invoiceId: string; balance: number }) {
  const [state, action, pending] = useFormAction<MarkPaidResult>(markAsPaid)
  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState('')
  if (state?.receiptId) return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-3">
      <CheckCircle2 className="size-5 text-green-700" />
      <span className="text-sm font-medium text-green-800">{state.ok}</span>
      <Link href={`/receipts/${state.receiptId}`} className="text-sm font-medium text-green-700 underline">View receipt</Link>
    </div>
  )
  if (balance <= 0) return null
  if (!open) return (
    <Button type="button" onClick={() => setOpen(true)} className="bg-green-600 text-white hover:bg-green-700">
      <CheckCircle2 /> Mark as paid · {money(balance)}
    </Button>
  )
  return (
    <form onSubmit={action} className="w-full space-y-3 rounded-lg border border-green-200 p-4">
      <input type="hidden" name="invoice_id" value={invoiceId} />
      <input type="hidden" name="balance" value={balance} />
      <p className="text-sm">Records the full balance of {money(balance)} as received and creates a receipt. For part of the balance, use Payments.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="paid_method">Paid by</Label>
          <select id="paid_method" name="method" required value={method} onChange={(e) => setMethod(e.target.value)} className={selectClass}>
            <option value="" disabled>Choose…</option>
            <option value="mpesa">M-Pesa</option>
            <option value="bank">Bank transfer</option>
            <option value="cheque">Cheque</option>
            <option value="cash">Cash</option>
            <option value="other">Other</option>
          </select>
        </div>
        {method && (
          <div className="space-y-1.5" key={method}>
            <Label htmlFor="paid_reference">{method === 'mpesa' ? 'M-Pesa transaction code' : method === 'cash' ? 'Reference (optional)' : 'Reference (slip, cheque or receipt no.)'}</Label>
            <Input id="paid_reference" name="reference" required={method !== 'cash'} className={method === 'mpesa' ? 'uppercase' : undefined}
                   placeholder={method === 'mpesa' ? 'e.g. TLXXXXXXXX' : undefined} />
          </div>
        )}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4" />
        I have checked that {money(balance)} was received.
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending} className="bg-green-600 text-white hover:bg-green-700">{pending ? 'Recording payment…' : 'Confirm payment'}</Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
        <FormMessage state={state} />
      </div>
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
        <MarkAsPaidButton invoiceId={invoiceId} balance={balance} />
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
