'use client'

import { createVoucher } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

export function VoucherForm() {
  const [state, action, pending] = useFormAction(createVoucher)
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="value">Voucher value (KES)</Label>
          <Input id="value" name="value" type="number" min={100} step={100} required placeholder="5000" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="recipient_name">Recipient name</Label>
          <Input id="recipient_name" name="recipient_name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="recipient_phone">Recipient phone</Label>
          <Input id="recipient_phone" name="recipient_phone" type="tel" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="recipient_email">Recipient email</Label>
          <Input id="recipient_email" name="recipient_email" type="email" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="message">Gift message (optional)</Label>
        <Textarea id="message" name="message" rows={2} />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Creating...' : 'Create voucher'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
