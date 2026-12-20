'use client'

import { useState } from 'react'
import { sendProposal, updateRequestStatus } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function RequestActions({ requestId, status, hasProposal }: { requestId: string; status: string; hasProposal: boolean }) {
  const [statusState, statusAction, statusPending] = useFormAction(updateRequestStatus)
  const [proposalState, proposalAction, proposalPending] = useFormAction(sendProposal)
  const [showProposal, setShowProposal] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {status === 'pending' && (
          <form onSubmit={statusAction}>
            <input type="hidden" name="id" value={requestId} />
            <input type="hidden" name="status" value="under_review" />
            <Button type="submit" disabled={statusPending} variant="outline">Start review</Button>
          </form>
        )}
        {(status === 'pending' || status === 'under_review') && !hasProposal && (
          <Button variant="outline" onClick={() => setShowProposal(!showProposal)}>
            {showProposal ? 'Cancel' : 'Write proposal'}
          </Button>
        )}
        {status === 'proposal_sent' && (
          <>
            <form onSubmit={statusAction}>
              <input type="hidden" name="id" value={requestId} />
              <input type="hidden" name="status" value="accepted" />
              <Button type="submit" disabled={statusPending}>Accept</Button>
            </form>
            <form onSubmit={statusAction}>
              <input type="hidden" name="id" value={requestId} />
              <input type="hidden" name="status" value="declined" />
              <Button type="submit" disabled={statusPending} variant="outline">Decline</Button>
            </form>
          </>
        )}
        {status !== 'cancelled' && status !== 'declined' && status !== 'accepted' && (
          <form onSubmit={statusAction}>
            <input type="hidden" name="id" value={requestId} />
            <input type="hidden" name="status" value="cancelled" />
            <Button type="submit" disabled={statusPending} variant="destructive">Cancel</Button>
          </form>
        )}
        <FormMessage state={statusState} />
      </div>

      {showProposal && (
        <Card>
          <CardHeader><CardTitle>Send Proposal</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={proposalAction} className="space-y-3">
              <input type="hidden" name="id" value={requestId} />
              <Textarea name="proposal_text" rows={5} placeholder="Describe the proposed formulation, ingredients, dosage and price…" required />
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={proposalPending}>{proposalPending ? 'Sending…' : 'Send proposal'}</Button>
                <FormMessage state={proposalState} />
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
