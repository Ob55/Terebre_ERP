'use client'

import { updateTemplate } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Template = {
  id: string; event_type: string; channel: string; subject: string | null
  body_template: string; variables: string[]; active: boolean
}

const EVENT_LABELS: Record<string, string> = {
  po_submitted: 'PO submitted to supplier',
  appointment_booked: 'Appointment booked',
  appointment_reminder: 'Appointment reminder',
  invoice_issued: 'Invoice issued',
  payment_matched: 'Payment matched',
  delivery_dispatched: 'Delivery dispatched',
  delivery_delivered: 'Delivery completed',
}

export function TemplateList({ templates }: { templates: Template[] }) {
  const [state, action, pending] = useFormAction(updateTemplate)
  return (
    <div className="space-y-4">
      {templates.map((t) => (
        <form key={t.id} onSubmit={action} className="rounded-lg border p-4 space-y-3">
          <input type="hidden" name="id" value={t.id} />
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">{EVENT_LABELS[t.event_type] ?? t.event_type}</p>
              <p className="text-xs text-muted-foreground">Channel: {t.channel} · Variables: {t.variables.join(', ')}</p>
            </div>
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="active" defaultChecked={t.active} /> Active
            </label>
          </div>
          {t.channel === 'email' && (
            <div className="space-y-1">
              <Label>Subject</Label>
              <Input name="subject" defaultValue={t.subject ?? ''} />
            </div>
          )}
          <div className="space-y-1">
            <Label>Message body</Label>
            <Textarea name="body_template" rows={3} defaultValue={t.body_template} />
          </div>
          <div className="flex items-center gap-4">
            <Button type="submit" variant="outline" size="sm" disabled={pending}>Save template</Button>
            <FormMessage state={state} />
          </div>
        </form>
      ))}
      {templates.length === 0 && <p className="text-sm text-muted-foreground">No message templates configured.</p>}
    </div>
  )
}
