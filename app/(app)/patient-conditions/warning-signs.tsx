'use client'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'
import { useFormAction } from '@/lib/use-form-action'
import { saveWarningSigns } from './actions'

// The clinic-first list, written by the herbalist or doctor. Patients tick it before asking for a plan.
export function WarningSigns({ signs }: { signs: string[] }) {
  const [state, action, pending] = useFormAction(saveWarningSigns)
  return (
    <form onSubmit={action} className="space-y-3 rounded-2xl border bg-card p-5 md:p-7">
      <h2 className="text-xl font-semibold tracking-tight"><label htmlFor="signs">Clinic-first warning signs</label></h2>
      <p className="text-sm text-muted-foreground">{signs.length ? 'A patient who ticks one cannot order until you clear them.' : 'The list is empty, so patients do not get a safety check yet. The doctor or herbalist should write it.'} One sign per line.</p>
      <Textarea id="signs" name="signs" rows={6} defaultValue={signs.join('\n')} />
      <div className="flex items-center gap-3"><Button type="submit" disabled={pending} size="sm">{pending ? 'Saving…' : 'Save list'}</Button><FormMessage state={state} /></div>
    </form>
  )
}
