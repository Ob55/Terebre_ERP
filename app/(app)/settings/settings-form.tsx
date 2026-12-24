'use client'

import { saveSettings } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { FormMessage, selectClass } from '@/components/form-message'

export type Settings = {
  company_name: string; address: string | null; physical_address: string | null; postal_address: string | null
  phone: string | null; email: string | null; website: string | null
  company_reg: string | null; kra_pin: string | null; tax_status_line: string | null
  paybill_no: string | null; mpesa_account_no: string | null
  bank_name: string | null; bank_branch: string | null; account_name: string | null
  account_number: string | null; swift_code: string | null
  customer_terms_days: number; supplier_terms_days: number; reminder_days: number[]
  default_supplier_id: string | null; invoice_footer: string | null; vat_registered: boolean; shop_open: boolean
  logo_url: string | null; signature_url: string | null; stamp_url: string | null
  quote_validity_days: number; brand_color: string | null
}
export type DocKind = { kind: string; prefix: string; per_year: boolean; pad: number; last_no: number }

const KIND_LABEL: Record<string, string> = {
  customer: 'Customer', sales_order: 'Sales order', invoice: 'Invoice', credit_note: 'Credit note',
  purchase_order: 'Purchase order', grn: 'Goods received', supplier_invoice: 'Supplier invoice',
  quotation: 'Quotation', delivery_note: 'Delivery note', receipt: 'Receipt',
}

function Field({ label, name, defaultValue, type = 'text', hint }: {
  label: string; name: string; defaultValue?: string | number | null; type?: string; hint?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} defaultValue={defaultValue ?? ''} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function SettingsForm({ settings: s, suppliers, kinds, shopTestUrl }: {
  settings: Settings; suppliers: { id: string; name: string }[]; kinds: DocKind[]; shopTestUrl: string
}) {
  const [state, action, pending] = useFormAction(saveSettings)
  const year = new Date().getFullYear()
  return (
    <form onSubmit={action} className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Company</CardTitle><CardDescription>Printed on invoices, POs and statements.</CardDescription></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" name="company_name" defaultValue={s.company_name} />
          <Field label="Company registration" name="company_reg" defaultValue={s.company_reg} />
          <Field label="KRA PIN" name="kra_pin" defaultValue={s.kra_pin} />
          <Field label="Phone" name="phone" defaultValue={s.phone} />
          <Field label="Email" name="email" type="email" defaultValue={s.email} />
          <Field label="Website" name="website" defaultValue={s.website} />
          <div className="sm:col-span-2"><Field label="Postal address" name="postal_address" defaultValue={s.postal_address ?? s.address} /></div>
          <div className="sm:col-span-2"><Field label="Physical address" name="physical_address" defaultValue={s.physical_address} /></div>
          <div className="sm:col-span-2">
            <Field label="Tax status line" name="tax_status_line" defaultValue={s.tax_status_line}
                   hint='Printed on documents, e.g. "VAT-exempt supply under the VAT Act 2013"' />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="logo">Logo (PNG or JPG, under 1 MB)</Label>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URL, tiny preview */}
              {s.logo_url && <img src={s.logo_url} alt="Current logo" className="h-10 w-auto rounded border bg-white p-1" />}
              <Input id="logo" name="logo" type="file" accept="image/png,image/jpeg" />
            </div>
            {s.logo_url && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="remove_logo" /> Remove logo</label>}
            <p className="text-xs text-muted-foreground">Printed on all documents.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="signature">Director signature (PNG, transparent bg)</Label>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s.signature_url && <img src={s.signature_url} alt="Signature" className="h-8 w-auto rounded border bg-white p-1" />}
              <Input id="signature" name="signature" type="file" accept="image/png" />
            </div>
            {s.signature_url && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="remove_signature" /> Remove signature</label>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="stamp">Company stamp (PNG, transparent bg)</Label>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s.stamp_url && <img src={s.stamp_url} alt="Stamp" className="h-8 w-auto rounded border bg-white p-1" />}
              <Input id="stamp" name="stamp" type="file" accept="image/png" />
            </div>
            {s.stamp_url && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="remove_stamp" /> Remove stamp</label>}
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="vat_registered" defaultChecked={s.vat_registered} /> VAT registered
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Payments and terms</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="M-Pesa paybill number" name="paybill_no" defaultValue={s.paybill_no}
                 hint="Customers use the invoice number as the account number." />
          <Field label="M-Pesa account number" name="mpesa_account_no" defaultValue={s.mpesa_account_no}
                 hint="If different from the invoice number on documents." />
          <div className="space-y-1.5">
            <Label htmlFor="default_supplier_id">Default supplier</Label>
            <select id="default_supplier_id" name="default_supplier_id" defaultValue={s.default_supplier_id ?? ''} className={selectClass}>
              <option value="">None</option>
              {suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">Custom-mix orders go onto this supplier&apos;s draft PO.</p>
          </div>
          <Field label="Customer terms (days)" name="customer_terms_days" type="number" defaultValue={s.customer_terms_days} />
          <Field label="Supplier terms (days)" name="supplier_terms_days" type="number" defaultValue={s.supplier_terms_days} />
          <Field label="Quote validity (days)" name="quote_validity_days" type="number" defaultValue={s.quote_validity_days} />
          <Field label="Reminder days, relative to due date" name="reminder_days" defaultValue={s.reminder_days.join(', ')}
                 hint="-2, 0, 3 means 2 days before, on the due date and 3 days after (day 5, 7 and 10)." />
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="invoice_footer">Invoice footer</Label>
            <Textarea id="invoice_footer" name="invoice_footer" defaultValue={s.invoice_footer ?? ''} rows={2} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Online shop</CardTitle><CardDescription>terebra.africa/shop. Only teas marked “Cleared for sale” with a KEBS permit number are sold.</CardDescription></CardHeader>
        <CardContent>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="shop_open" defaultChecked={s.shop_open} /> Online shop open
          </label>
          <p className="mt-3 text-sm text-muted-foreground">
            To check a payment, open the <a href={shopTestUrl} target="_blank" rel="noreferrer" className="font-medium text-foreground underline">test link</a>.
            It shows a KES 1 item. While M-Pesa is in test mode every visitor sees that item; untick the box above to hide it.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Bank details</CardTitle><CardDescription>Printed on invoices and quotations.</CardDescription></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Bank name" name="bank_name" defaultValue={s.bank_name} />
          <Field label="Branch" name="bank_branch" defaultValue={s.bank_branch} />
          <Field label="Account name" name="account_name" defaultValue={s.account_name} />
          <Field label="Account number" name="account_number" defaultValue={s.account_number} />
          <Field label="SWIFT code" name="swift_code" defaultValue={s.swift_code} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Document numbers</CardTitle>
          <CardDescription>Numbers are gapless and never reused, so only the prefix can change.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kinds.map((k) => {
            const next = `${k.per_year ? `${year}-` : ''}${String(k.last_no + 1).padStart(k.pad, '0')}`
            return (
              <div key={k.kind} className="space-y-1.5">
                <Label htmlFor={`prefix:${k.kind}`}>{KIND_LABEL[k.kind] ?? k.kind}</Label>
                <Input id={`prefix:${k.kind}`} name={`prefix:${k.kind}`} defaultValue={k.prefix} />
                <p className="text-xs text-muted-foreground">Next: {k.prefix}-{next}</p>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
