'use client'

import { useState } from 'react'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'
import type { ActionState } from '@/lib/types'

// A correction button (void, cancel, reverse): opens a small form that asks for the reason.
export function ReasonForm({ action, id, button, label, explain, destructive = true }: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>
  id: string; button: string; label?: string; explain?: string; destructive?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [state, submit, pending] = useFormAction(action)
  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>{button}</Button>
  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-destructive/40 p-4">
      <input type="hidden" name="id" value={id} />
      {explain && <p className="text-sm">{explain}</p>}
      <div className="space-y-1.5">
        <Label htmlFor={`reason-${id}`}>{label ?? 'Reason'}</Label>
        <Input id={`reason-${id}`} name="reason" required autoFocus />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={pending}>{pending ? 'Saving…' : button}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
