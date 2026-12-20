'use client'

import { Phone, MapPin, MessageSquare, Mail, StickyNote, CalendarClock } from 'lucide-react'
import { logActivity } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

const TYPES = [
  { value: 'call', label: 'Call', icon: Phone },
  { value: 'visit', label: 'Visit', icon: MapPin },
  { value: 'sms', label: 'SMS', icon: MessageSquare },
  { value: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'note', label: 'Note', icon: StickyNote },
  { value: 'follow_up', label: 'Follow-up', icon: CalendarClock },
] as const

export function ActivityForm({ customerId }: { customerId: string }) {
  const [state, action, pending] = useFormAction(logActivity, { resetOnOk: true })
  return (
    <form onSubmit={action} className="space-y-3">
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="activity_type">Type</Label>
          <select id="activity_type" name="activity_type" required className="w-full rounded-lg border bg-background px-3 py-2 text-sm">
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="subject">Subject</Label>
          <Input id="subject" name="subject" required placeholder="Called about reorder" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="body">Details</Label>
        <Textarea id="body" name="body" rows={2} placeholder="Notes from the interaction..." />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="outcome">Outcome</Label>
          <Input id="outcome" name="outcome" placeholder="Will order next week" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="follow_up_date">Follow-up date</Label>
          <Input id="follow_up_date" name="follow_up_date" type="date" />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} size="sm">{pending ? 'Saving...' : 'Log activity'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
