'use client'

import { useFormAction } from '@/lib/use-form-action'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { cancelPrescription } from '../actions'

export function CancelPrescription({ id }: { id: string }) {
  const [state, action, pending] = useFormAction(cancelPrescription)
  return (
    <form onSubmit={(e) => { if (confirm('Cancel this prescription? The patient will see that it is cancelled.')) action(e); else e.preventDefault() }}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>{pending ? 'Cancelling…' : 'Cancel prescription'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
