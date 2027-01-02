'use client'

import { saveCampaign } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type Campaign = {
  id?: string; name: string; channel: string; kind: string
  offer_id: string | null; audience_filter: Record<string, unknown>
  scheduled_at: string | null; message_body: string | null; notes: string | null
}
type Offer = { id: string; code: string; name: string | null }

const defaults: Campaign = {
  name: '', channel: 'sms', kind: 'marketing', offer_id: null,
  audience_filter: {}, scheduled_at: null, message_body: null, notes: null,
}

export function CampaignForm({ campaign = defaults, offers }: { campaign?: Campaign; offers: Offer[] }) {
  const c = campaign
  const [state, action, pending] = useFormAction(saveCampaign)
  return (
    <form onSubmit={action} className="form-wide space-y-5 rounded-2xl border bg-card p-5 md:p-7">
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <input type="hidden" name="audience_filter" value={JSON.stringify(c.audience_filter)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Campaign name *</Label>
          <Input name="name" required defaultValue={c.name} />
        </div>
        <div className="space-y-1.5">
          <Label>Channel</Label>
          <select name="channel" defaultValue={c.channel} className="flex h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="sms">SMS</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Type</Label>
          <select name="kind" defaultValue={c.kind} className="flex h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="marketing">Marketing</option>
            <option value="service">Service</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Offer code (optional)</Label>
          <select name="offer_id" defaultValue={c.offer_id ?? ''} className="flex h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="">No offer</option>
            {offers.map((o) => <option key={o.id} value={o.id}>{o.code} {o.name ? `- ${o.name}` : ''}</option>)}
          </select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Scheduled send time (optional)</Label>
          <Input name="scheduled_at" type="datetime-local" defaultValue={c.scheduled_at?.slice(0, 16) ?? ''} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Message body *</Label>
        <Textarea name="message_body" rows={5} required defaultValue={c.message_body ?? ''} placeholder="Hi {{first_name}}, ..." />
        <p className="text-xs text-muted-foreground">Use {'{{first_name}}'}, {'{{product}}'}, {'{{offer_code}}'}, {'{{portal_link}}'} for dynamic fields.</p>
      </div>
      <div className="space-y-1.5">
        <Label>Internal notes</Label>
        <Textarea name="notes" rows={2} defaultValue={c.notes ?? ''} />
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{c.id ? 'Save campaign' : 'Create campaign'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
