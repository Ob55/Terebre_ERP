'use client'

import { pauseSubscription, resumeSubscription, cancelSubscription } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

export function SubscriptionActions({ id, status }: { id: string; status: string }) {
  const [pauseState, pauseAction, pausePending] = useFormAction(pauseSubscription)
  const [resumeState, resumeAction, resumePending] = useFormAction(resumeSubscription)
  const [cancelState, cancelAction, cancelPending] = useFormAction(cancelSubscription)
  return (
    <div className="flex flex-wrap items-center gap-3">
      {status === 'active' && (
        <form onSubmit={pauseAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="outline" disabled={pausePending}>{pausePending ? 'Pausing...' : 'Pause'}</Button>
        </form>
      )}
      {status === 'paused' && (
        <form onSubmit={resumeAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="outline" disabled={resumePending}>{resumePending ? 'Resuming...' : 'Resume'}</Button>
        </form>
      )}
      {status !== 'cancelled' && (
        <form onSubmit={cancelAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="destructive" disabled={cancelPending}>{cancelPending ? 'Cancelling...' : 'Cancel subscription'}</Button>
        </form>
      )}
      <FormMessage state={pauseState ?? resumeState ?? cancelState} />
    </div>
  )
}
