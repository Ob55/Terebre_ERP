'use client'

import { useState } from 'react'
import { recordPayment } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'
import { money } from '@/lib/format'

type OpenInvoice = { id: string; invoice_no: string; customer: string; balance: number }

// hideInvoice: the invoice is already chosen (the payment popup), so no invoice picker. cash: opened from the Cash tab.
export function RecordPaymentForm({ invoices, isAdmin, defaultInvoice, hideInvoice, cash, email }: { invoices: OpenInvoice[]; isAdmin: boolean; defaultInvoice?: string; hideInvoice?: boolean; cash?: boolean; email?: string | null }) {
  const [state, action, pending] = useFormAction(recordPayment)
  const [method, setMethod] = useState(cash ? 'cash' : 'mpesa')
  const [invoice, setInvoice] = useState(defaultInvoice ?? '')
  const inv = invoices.find((i) => i.id === invoice)
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {cash ? <input type="hidden" name="method" value="cash" /> : <div className="space-y-1.5">
          <Label htmlFor="method">Paid by</Label>
          <select id="method" name="method" value={method} onChange={(e) => setMethod(e.target.value)} className={selectClass}>
            <option value="mpesa">M-Pesa paybill</option>
            <option value="bank">Bank transfer</option>
            <option value="cheque">Cheque</option>
            {isAdmin && <option value="cash">Cash (Admin exception)</option>}
            <option value="other">Other</option>
          </select>
        </div>}
        {method === 'mpesa' ? (
          <div className="space-y-1.5">
            <Label htmlFor="mpesa_code">M-Pesa transaction code</Label>
            <Input id="mpesa_code" name="mpesa_code" required pattern="[A-Za-z0-9]{10}" maxLength={10} placeholder="e.g. TLXXXXXXXX"
                   className="uppercase" title="10 letters and digits from the M-Pesa message" />
          </div>
        ) : method === 'cash' ? (
          <div className="space-y-1.5"><Label>Receipt number</Label><p className="text-sm leading-9 text-muted-foreground">Created by the system when you save</p></div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="reference">Reference (slip, cheque or receipt no.)</Label>
            <Input id="reference" name="reference" required />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (KES)</Label>
          <Input id="amount" name="amount" type="number" step="0.01" min="1" required defaultValue={inv?.balance || undefined} key={invoice} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="received_on">Date received</Label>
          <Input id="received_on" name="received_on" type="date" max={today} defaultValue={today} required />
        </div>
        {hideInvoice ? <input type="hidden" name="invoice_id" value={invoice} /> : <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="invoice_id">Invoice</Label>
          <select id="invoice_id" name="invoice_id" value={invoice} onChange={(e) => setInvoice(e.target.value)} className={selectClass}>
            <option value="">Match automatically from the account number below</option>
            {invoices.map((i) => <option key={i.id} value={i.id}>{i.invoice_no} · {i.customer} · {money(i.balance)} due</option>)}
          </select>
        </div>}
        {!invoice && (
          <div className="space-y-1.5">
            <Label htmlFor="bill_ref">Account number the customer used</Label>
            <Input id="bill_ref" name="bill_ref" placeholder="e.g. TB-2026-0001 or phone" />
          </div>
        )}
        <div className="space-y-1.5"><Label htmlFor="payer_name">Payer name</Label><Input id="payer_name" name="payer_name" /></div>
        <div className="space-y-1.5"><Label htmlFor="msisdn">Payer phone</Label><Input id="msisdn" name="msisdn" type="tel" /></div>
        {hideInvoice && <div className="space-y-1.5"><Label htmlFor="email">Email for the receipt (optional)</Label><Input id="email" name="email" type="email" placeholder="customer@example.com" defaultValue={email ?? ''} /></div>}
      </div>
      <ManualEntryFields isAdmin={isAdmin} dateLabel="Booking date" />
      {method === 'mpesa' && <p className="text-xs text-muted-foreground">Each M-Pesa code can only be recorded once, so the automatic confirmation will never double-post it.</p>}
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : cash ? 'Record cash payment' : 'Record payment'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
