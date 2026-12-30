'use client'

import { Loader2 } from 'lucide-react'
import { addCondition } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { CONDITION_MAX } from '@/lib/patient'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export function ConditionForm({ phone }: { phone: string }) {
  const [state, action, pending] = useFormAction(addCondition, { resetOnOk: true })
  return (
    <form onSubmit={action} className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Tell the doctor</h2>
      <div className="space-y-2">
        <Label htmlFor="condition">Medical condition</Label>
        <Textarea id="condition" name="condition" required rows={4} maxLength={CONDITION_MAX} className="min-h-28 rounded-lg text-sm"
                  placeholder="What is troubling you, and since when? Include any medicine you take." />
        <p className="text-sm text-muted-foreground">The doctor will call you on <strong>{phone}</strong>.</p>
      </div>
      <label className="flex items-start gap-3 text-sm text-muted-foreground">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-[#3F7A22]" />
        I agree that the Terebra care team may read this and call me about it.
      </label>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="h-10 rounded-lg bg-sidebar text-sm font-medium text-white hover:bg-sidebar/90">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? 'Sending...' : 'Send to the doctor'}
      </Button>
    </form>
  )
}
