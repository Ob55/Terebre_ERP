'use client'

import { Check } from 'lucide-react'
import { markCalled } from './actions'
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
