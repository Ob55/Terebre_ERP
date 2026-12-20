'use client'

import { approveAdvance, disburseAdvance, markAccounted } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Role } from '@/lib/types'

type Props = { advance: { id: string; status: string; amount: number }; role: Role }

export function AdvanceActions({ advance, role }: Props) {
  const [approveState, approveAction, approvePending] = useFormAction(approveAdvance)
  const [disburseState, disburseAction, disbursePending] = useFormAction(disburseAdvance)
  const [accountState, accountAction, accountPending] = useFormAction(markAccounted)

  if (role === 'viewer') return null

  return (
    <Card>
      <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {advance.status === 'requested' && role === 'admin' && (
          <form onSubmit={approveAction}>
            <input type="hidden" name="advance_id" value={advance.id} />
            <div className="flex items-center gap-4">
              <Button type="submit" disabled={approvePending}>{approvePending ? 'Approving…' : 'Approve advance'}</Button>
              <FormMessage state={approveState} />
            </div>
          </form>
        )}
        {advance.status === 'approved' && role === 'admin' && (
          <form onSubmit={disburseAction}>
            <input type="hidden" name="advance_id" value={advance.id} />
            <input type="hidden" name="amount" value={advance.amount} />
            <div className="flex items-center gap-4">
              <Button type="submit" disabled={disbursePending}>{disbursePending ? 'Disbursing…' : 'Mark as disbursed'}</Button>
              <FormMessage state={disburseState} />
            </div>
          </form>
        )}
        {advance.status === 'disbursed' && (
          <form onSubmit={accountAction}>
            <input type="hidden" name="advance_id" value={advance.id} />
            <div className="flex items-center gap-4">
              <Button type="submit" disabled={accountPending}>{accountPending ? 'Processing…' : 'Mark as accounted'}</Button>
              <FormMessage state={accountState} />
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
