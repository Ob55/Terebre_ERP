'use client'

import { createAppointment } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

const MODE_LABELS: Record<string, string> = {
  in_person_nyeri: 'In-person (Nyeri)',
  in_person_nairobi: 'In-person (Nairobi)',
  phone: 'Phone call',
  video: 'Video call',
}

export function AppointmentForm({ customers, defaultCustomer }: {
  customers: { id: string; label: string }[]; defaultCustomer?: string
}) {
  const [state, action, pending] = useFormAction(createAppointment)
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="customer_id">Customer</Label>
        <select id="customer_id" name="customer_id" defaultValue={defaultCustomer} className={selectClass} required>
          <option value="">Choose a customer…</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="scheduled_date">Date</Label>
          <Input id="scheduled_date" name="scheduled_date" type="date" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="scheduled_time">Time</Label>
          <Input id="scheduled_time" name="scheduled_time" type="time" required defaultValue="09:00" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mode">Mode</Label>
          <select id="mode" name="mode" defaultValue="in_person_nyeri" className={selectClass}>
            {Object.entries(MODE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="duration_min">Duration (minutes)</Label>
          <Input id="duration_min" name="duration_min" type="number" min={15} step={15} defaultValue={30} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="practitioner">Practitioner</Label>
        <Input id="practitioner" name="practitioner" defaultValue="Dr Githae" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" rows={2} />
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Booking…' : 'Book appointment'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
