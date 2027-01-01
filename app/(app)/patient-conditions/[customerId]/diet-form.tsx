'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'
import { useFormAction } from '@/lib/use-form-action'
import { saveDietPlan } from '../actions'

export function DietForm({ customerId }: { customerId: string }) {
  const [state, action, pending] = useFormAction(saveDietPlan)
  return (
    <form key={state?.ok ? 'sent' : 'form'} onSubmit={action} className="space-y-4">
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="space-y-1.5"><Label htmlFor="diet-title">Title</Label><Input id="diet-title" name="title" required maxLength={150} placeholder="First 4 weeks" /></div>
      <p className="text-sm text-muted-foreground">One food per line. Leave a meal empty to skip it.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {['Breakfast', 'Mid-morning', 'Lunch', 'Afternoon', 'Supper'].map((m) => <div key={m} className="space-y-1.5"><Label htmlFor={`meal-${m}`}>{m}</Label><Textarea id={`meal-${m}`} name={`meal:${m}`} rows={3} /></div>)}
        <div className="space-y-1.5"><Label htmlFor="diet-notes">Advice (optional)</Label><Textarea id="diet-notes" name="notes" rows={3} maxLength={2000} /></div>
      </div>
      <div className="flex items-center gap-3"><Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send diet plan'}</Button><FormMessage state={state} /></div>
    </form>
  )
}
