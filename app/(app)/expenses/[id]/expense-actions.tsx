'use client'

import { submitExpense, approveExpense, rejectExpense, markExpensePaid } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Role } from '@/lib/types'

type Props = { expense: { id: string; status: string; staff_id: string }; role: Role; userId: string }

export function ExpenseActions({ expense, role, userId }: Props) {
  const [submitState, submitAction, submitPending] = useFormAction(submitExpense)
  const [approveState, approveAction, approvePending] = useFormAction(approveExpense)
  const [rejectState, rejectAction, rejectPending] = useFormAction(rejectExpense)
  const [paidState, paidAction, paidPending] = useFormAction(markExpensePaid)

  if (role === 'viewer') return null

  return (
    <Card>
      <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {expense.status === 'draft' && (
          <form onSubmit={submitAction}>
            <input type="hidden" name="expense_id" value={expense.id} />
            <div className="flex items-center gap-4">
              <Button type="submit" disabled={submitPending}>{submitPending ? 'Submitting…' : 'Submit for approval'}</Button>
              <FormMessage state={submitState} />
            </div>
          </form>
        )}
        {expense.status === 'submitted' && role === 'admin' && expense.staff_id !== userId && (
          <div className="space-y-4">
            <form onSubmit={approveAction}>
              <input type="hidden" name="expense_id" value={expense.id} />
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={approvePending}>{approvePending ? 'Approving…' : 'Approve'}</Button>
                <FormMessage state={approveState} />
              </div>
            </form>
            <form onSubmit={rejectAction} className="space-y-2">
              <input type="hidden" name="expense_id" value={expense.id} />
              <div className="space-y-1.5">
                <Label htmlFor="reason">Rejection reason</Label>
                <Input id="reason" name="reason" required placeholder="Why is this being rejected?" />
              </div>
              <div className="flex items-center gap-4">
                <Button type="submit" variant="destructive" disabled={rejectPending}>{rejectPending ? 'Rejecting…' : 'Reject'}</Button>
                <FormMessage state={rejectState} />
              </div>
            </form>
          </div>
        )}
        {expense.status === 'approved' && role === 'admin' && (
          <form onSubmit={paidAction}>
            <input type="hidden" name="expense_id" value={expense.id} />
            <div className="flex items-center gap-4">
              <Button type="submit" disabled={paidPending}>{paidPending ? 'Processing…' : 'Mark as paid'}</Button>
              <FormMessage state={paidState} />
            </div>
          </form>
        )}
        {expense.status === 'submitted' && expense.staff_id === userId && (
          <p className="text-sm text-muted-foreground">Waiting for admin approval. You cannot approve your own expenses.</p>
        )}
      </CardContent>
    </Card>
  )
}
