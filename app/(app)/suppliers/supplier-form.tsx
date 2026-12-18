'use client'

import { saveSupplier } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Supplier = {
  id: string; name: string; contact_person: string | null; phone: string | null; email: string | null; kra_pin: string | null
  address: string | null; payment_details: string | null; terms_days: number | null; active: boolean
}

export function SupplierForm({ supplier, readOnly }: { supplier?: Supplier; readOnly?: boolean }) {
  const [state, action, pending] = useFormAction(saveSupplier)
  const field = (name: keyof Supplier, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={(supplier?.[name] as string | number | null) ?? ''} disabled={readOnly} {...props} />
    </div>
  )
  return (
    <form onSubmit={action} className="space-y-4">
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('name', 'Name', { required: true })}
        {field('contact_person', 'Contact person')}
        {field('phone', 'Phone', { type: 'tel' })}
        {field('email', 'Email (POs and payment advice go here)', { type: 'email' })}
        {field('kra_pin', 'KRA PIN')}
        {field('terms_days', 'Payment terms (days)', { type: 'number', min: 0, max: 365, placeholder: 'Default from settings' })}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="address">Address</Label>
          <Input id="address" name="address" defaultValue={supplier?.address ?? ''} disabled={readOnly} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="payment_details">Payment details (bank, paybill)</Label>
          <Textarea id="payment_details" name="payment_details" rows={2} defaultValue={supplier?.payment_details ?? ''} disabled={readOnly} />
        </div>
        {supplier && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={supplier.active} disabled={readOnly} /> Active
          </label>
        )}
      </div>
      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : supplier ? 'Save changes' : 'Add supplier'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
