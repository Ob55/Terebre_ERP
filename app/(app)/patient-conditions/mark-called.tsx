'use client'

import { Check, PhoneMissed, ShieldCheck } from 'lucide-react'
import { clearWarning, markCalled, noAnswer } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'

export function MarkCalledButton({ id }: { id: string }) {
  const [state, action, pending] = useFormAction(markCalled)
  return (
    <form onSubmit={action} className="space-y-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" disabled={pending} variant="outline" size="sm"><Check className="size-4" /> {pending ? 'Saving…' : 'Mark as called'}</Button>
      <FormMessage state={state} />
    </form>
  )
}

/** The patient then sees "We tried to reach you". */
export function NoAnswerButton({ id, tries }: { id: string; tries: number }) {
  const [state, action, pending] = useFormAction(noAnswer)
  return (
    <form onSubmit={action} className="space-y-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" disabled={pending} variant="outline" size="sm"><PhoneMissed className="size-4" /> {pending ? 'Saving…' : tries ? `No answer again (tried ${tries})` : 'No answer'}</Button>
      <FormMessage state={state} />
    </form>
  )
}

export function ClearWarningButton({ id }: { id: string }) {
  const [state, action, pending] = useFormAction(clearWarning)
  return (
    <form onSubmit={action} className="mt-3 space-y-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" disabled={pending} size="sm" onClick={(e) => { if (!window.confirm('Has a doctor or clinic seen them? Ordering opens for this patient.')) e.preventDefault() }}><ShieldCheck className="size-4" /> {pending ? 'Saving…' : 'A clinic has seen them. Allow orders'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
