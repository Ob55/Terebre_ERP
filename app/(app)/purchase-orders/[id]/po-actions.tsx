'use client'

import { useActionState, useState } from 'react'
import { setPoStatus } from '../actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormMessage, selectClass } from '@/components/form-message'

type Move = { status: string; label: string; needsReason?: boolean; variant?: 'outline' | 'destructive' | 'default' }

// Status buttons allowed for this PO and role (the database enforces the same rules).
export function PoStatusActions({ poId, moves, overrides }: { poId: string; moves: Move[]; overrides: string[] }) {
  const [state, action, pending] = useActionState(setPoStatus, null)
  const [reasonFor, setReasonFor] = useState<string | null>(null)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {moves.map((m) => m.needsReason ? (
          <Button key={m.status} type="button" variant={m.variant ?? 'outline'} onClick={() => setReasonFor(m.status)}>{m.label}</Button>
        ) : (
          <form key={m.status} action={action}>
            <input type="hidden" name="po_id" value={poId} />
            <input type="hidden" name="status" value={m.status} />
            <Button type="submit" variant={m.variant ?? 'outline'} disabled={pending}>{m.label}</Button>
          </form>
        ))}
      </div>
      {reasonFor && (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="po_id" value={poId} />
          <input type="hidden" name="status" value={reasonFor} />
          <Input name="reason" required placeholder={`Reason (${reasonFor.replace('_', ' ')})`} className="max-w-sm" autoFocus />
          <Button type="submit" disabled={pending}>Confirm</Button>
          <Button type="button" variant="ghost" onClick={() => setReasonFor(null)}>Cancel</Button>
        </form>
      )}
      {overrides.length > 0 && (
        <form action={action} className="flex flex-wrap items-center gap-2 border-t pt-3">
          <input type="hidden" name="po_id" value={poId} />
          <span className="text-sm text-muted-foreground">Admin override:</span>
          <select name="status" className={`${selectClass} w-44`} required defaultValue="">
            <option value="" disabled>Set status…</option>
            {overrides.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <Input name="reason" placeholder="Reason" className="max-w-xs" />
          <Button type="submit" variant="outline" disabled={pending}>Apply</Button>
        </form>
      )}
      <FormMessage state={state} />
    </div>
  )
}
