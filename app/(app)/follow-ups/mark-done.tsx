'use client'

import { Check } from 'lucide-react'
import { markFollowUpDone } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'

export function MarkDoneButton({ id }: { id: string }) {
  const [, action, pending] = useFormAction(markFollowUpDone)
  return (
    <form onSubmit={action}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" disabled={pending} variant="ghost" size="sm"><Check className="size-4" /> {pending ? '...' : 'Done'}</Button>
    </form>
  )
}
