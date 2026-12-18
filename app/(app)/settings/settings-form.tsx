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
  company_name: string; address: string | null; phone: string | null; email: string | null
  kra_pin: string | null; paybill_no: string | null; customer_terms_days: number
  supplier_terms_days: number; reminder_days: number[]; default_supplier_id: string | null
  invoice_footer: string | null; vat_registered: boolean; logo_url: string | null
}
export type DocKind = { kind: string; prefix: string; per_year: boolean; pad: number; last_no: number }

const KIND_LABEL: Record<string, string> = {
  customer: 'Customer', sales_order: 'Sales order', invoice: 'Invoice', credit_note: 'Credit note',
  purchase_order: 'Purchase order', grn: 'Goods received', supplier_invoice: 'Supplier invoice',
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

export function SettingsForm({ settings: s, suppliers, kinds }: {
  settings: Settings; suppliers: { id: string; name: string }[]; kinds: DocKind[]
}) {
  const [state, action, pending] = useFormAction(saveSettings)
  const year = new Date().getFullYear()
  return (
    <form onSubmit={action} className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Company</CardTitle><CardDescription>Printed on invoices, POs and statements.</CardDescription></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" name="company_name" defaultValue={s.company_name} />
          <Field label="KRA PIN" name="kra_pin" defaultValue={s.kra_pin} />
          <Field label="Phone" name="phone" defaultValue={s.phone} />
          <Field label="Email" name="email" type="email" defaultValue={s.email} />
          <div className="sm:col-span-2"><Field label="Address" name="address" defaultValue={s.address} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="logo">Logo (PNG or JPG, under 1 MB)</Label>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URL, tiny preview */}
              {s.logo_url && <img src={s.logo_url} alt="Current logo" className="h-10 w-auto rounded border bg-white p-1" />}
              <Input id="logo" name="logo" type="file" accept="image/png,image/jpeg" />
            </div>
            {s.logo_url && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="remove_logo" /> Remove logo</label>}
            <p className="text-xs text-muted-foreground">Printed on invoices, POs and statements.</p>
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
          <div className="space-y-1.5">
            <Label htmlFor="default_supplier_id">Default supplier</Label>
            <select id="default_supplier_id" name="default_supplier_id" defaultValue={s.default_supplier_id ?? ''} className={selectClass}>
              <option value="">None</option>
              {suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">Custom-mix orders go onto this supplier’s draft PO.</p>
          </div>
          <Field label="Customer terms (days)" name="customer_terms_days" type="number" defaultValue={s.customer_terms_days} />
          <Field label="Supplier terms (days)" name="supplier_terms_days" type="number" defaultValue={s.supplier_terms_days} />
          <Field label="Reminder days, relative to due date" name="reminder_days" defaultValue={s.reminder_days.join(', ')}
                 hint="-2, 0, 3 means 2 days before, on the due date and 3 days after (day 5, 7 and 10)." />
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="invoice_footer">Invoice footer</Label>
            <Textarea id="invoice_footer" name="invoice_footer" defaultValue={s.invoice_footer ?? ''} rows={2} />
          </div>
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
