'use client'

import { useState } from 'react'
import { updateAppointment, recordOutcome } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function AppointmentActions({ appointmentId, status }: { appointmentId: string; status: string }) {
  const [statusState, statusAction, statusPending] = useFormAction(updateAppointment)
  const [outcomeState, outcomeAction, outcomePending] = useFormAction(recordOutcome)
  const [showOutcome, setShowOutcome] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {status === 'booked' && (
          <form onSubmit={statusAction}>
            <input type="hidden" name="id" value={appointmentId} />
            <input type="hidden" name="status" value="confirmed" />
            <Button type="submit" disabled={statusPending}>Confirm</Button>
          </form>
        )}
        {(status === 'booked' || status === 'confirmed') && (
          <form onSubmit={statusAction}>
            <input type="hidden" name="id" value={appointmentId} />
            <input type="hidden" name="status" value="in_progress" />
            <Button type="submit" disabled={statusPending} variant="outline">Start</Button>
          </form>
        )}
        {status === 'in_progress' && (
          <Button variant="outline" onClick={() => setShowOutcome(!showOutcome)}>
            {showOutcome ? 'Cancel' : 'Record outcome'}
          </Button>
        )}
        {(status === 'booked' || status === 'confirmed') && (
          <>
            <form onSubmit={statusAction}>
              <input type="hidden" name="id" value={appointmentId} />
              <input type="hidden" name="status" value="no_show" />
              <Button type="submit" disabled={statusPending} variant="outline">No show</Button>
            </form>
            <form onSubmit={statusAction}>
              <input type="hidden" name="id" value={appointmentId} />
              <input type="hidden" name="status" value="cancelled" />
              <Button type="submit" disabled={statusPending} variant="destructive">Cancel</Button>
            </form>
          </>
        )}
        <FormMessage state={statusState} />
      </div>

      {showOutcome && (
        <Card>
          <CardHeader><CardTitle>Record Outcome</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={outcomeAction} className="space-y-3">
              <input type="hidden" name="id" value={appointmentId} />
              <div className="space-y-1.5">
                <Label htmlFor="outcome_notes">Outcome notes</Label>
                <Textarea id="outcome_notes" name="outcome_notes" rows={4} required placeholder="Summary of the consultation, recommendations, prescriptions…" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="follow_up_date">Follow-up date (optional)</Label>
                <Input id="follow_up_date" name="follow_up_date" type="date" />
              </div>
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={outcomePending}>{outcomePending ? 'Saving…' : 'Save outcome'}</Button>
                <FormMessage state={outcomeState} />
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
