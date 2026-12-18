'use client'

import { postGrn } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'

type Line = { id: string; description: string; qty: number; received: number; stock: boolean }

export function GrnForm({ poId, lines, isAdmin }: { poId: string; lines: Line[]; isAdmin: boolean }) {
  const [state, action, pending] = useFormAction(postGrn)
  return (
    <form onSubmit={action} className="space-y-4">
      <input type="hidden" name="po_id" value={poId} />
      <div className="divide-y rounded-lg border">
        {lines.map((l) => {
          const open = Math.max(0, l.qty - l.received)
          return (
            <div key={l.id} className="flex flex-wrap items-center gap-4 p-3">
              <div className="min-w-60 flex-1">
                <p className="font-medium">{l.description}</p>
                <p className="text-xs text-muted-foreground">Ordered {l.qty} · received so far {l.received}{!l.stock && ' · made to order (no stock change)'}</p>
              </div>
              <div className="w-36 space-y-1">
                <Label htmlFor={`qty:${l.id}`} className="text-xs">Received now</Label>
                <Input id={`qty:${l.id}`} name={`qty:${l.id}`} type="number" min="0" max={open} step="any" defaultValue={open || ''} disabled={open === 0} />
              </div>
            </div>
          )
        })}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes (delivery note number, condition, shortages)</Label>
        <Textarea id="notes" name="notes" rows={2} />
      </div>
      <ManualEntryFields isAdmin={isAdmin} dateLabel="Date received" />
      <p className="text-xs text-muted-foreground">SOP: count the goods against the delivery note before saving. Stock goes up as soon as you save.</p>
      <div className="flex items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>{pending ? 'Saving…' : 'Record goods received'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
