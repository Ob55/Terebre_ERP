'use client'

import { addCareNote } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

export function CareNoteForm({ customerId }: { customerId: string }) {
  const [state, action, pending] = useFormAction(addCareNote, { resetOnOk: true })
  return (
    <form onSubmit={action} className="mt-4 space-y-3 border-t pt-4">
      <p className="text-sm font-medium">Add care note</p>
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="author_role">Your role</Label>
          <select id="author_role" name="author_role" className={selectClass}>
            <option value="herbalist">Herbalist</option>
            <option value="nutritionist">Nutritionist</option>
            <option value="clinical_advisor">Clinical advisor</option>
            <option value="care_coordinator">Care coordinator</option>
            <option value="health_coach">Health coach</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="note_type">Type</Label>
          <select id="note_type" name="note_type" className={selectClass}>
            <option value="general">General</option>
            <option value="consultation">Consultation</option>
            <option value="follow_up">Follow-up</option>
            <option value="recommendation">Recommendation</option>
            <option value="red_flag">Red flag</option>
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="content">Note</Label>
        <Textarea id="content" name="content" rows={3} required />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Saving...' : 'Add note'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
