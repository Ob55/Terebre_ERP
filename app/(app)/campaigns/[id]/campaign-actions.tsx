'use client'

import { approveCampaign, cancelCampaign } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

export function CampaignActions({ id, status, isAdmin }: { id: string; status: string; isAdmin: boolean }) {
  const [approveState, approveAction, approvePending] = useFormAction(approveCampaign)
  const [cancelState, cancelAction, cancelPending] = useFormAction(cancelCampaign)

  return (
    <div className="flex flex-wrap items-center gap-3">
      {status === 'draft' && isAdmin && (
        <form onSubmit={approveAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" disabled={approvePending}>Approve campaign</Button>
        </form>
      )}
      {['draft', 'pending_approval', 'approved', 'scheduled'].includes(status) && (
        <form onSubmit={cancelAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="destructive" disabled={cancelPending}>Cancel</Button>
        </form>
      )}
      <FormMessage state={approveState} />
      <FormMessage state={cancelState} />
    </div>
  )
}
