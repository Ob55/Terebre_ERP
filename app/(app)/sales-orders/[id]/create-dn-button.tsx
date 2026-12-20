'use client'

import { useActionState, useState } from 'react'
import { Truck } from 'lucide-react'
import { createDeliveryNote } from '../../delivery-notes/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

type SoLine = { id: string; description: string; qty: number; delivered: number }

export function CreateDnButton({ soId, soLines }: { soId: string; soLines: SoLine[] }) {
  const [state, action, pending] = useActionState(createDeliveryNote, null)
  const [open, setOpen] = useState(false)
  const [quantities, setQuantities] = useState<Record<string, string>>({})

  const setQty = (lineId: string, val: string) => setQuantities((q) => ({ ...q, [lineId]: val }))

  const remaining = soLines.filter((l) => Number(l.qty) - Number(l.delivered) > 0)

  if (!remaining.length) return null

  const linesPayload = remaining
    .filter((l) => Number(quantities[l.id] || 0) > 0)
    .map((l) => ({ so_line_id: l.id, delivered: Number(quantities[l.id] || 0) }))

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Truck /> Create delivery note
      </Button>
    )
  }

  return (
    <form action={action} className="rounded-lg border p-4 space-y-4">
      <input type="hidden" name="so_id" value={soId} />
      <input type="hidden" name="lines" value={JSON.stringify(linesPayload)} />
      <p className="font-medium">New delivery note</p>
      <div className="space-y-2">
        {remaining.map((l) => {
          const left = Number(l.qty) - Number(l.delivered)
          return (
            <div key={l.id} className="flex items-center gap-3 text-sm">
              <span className="flex-1">{l.description}</span>
              <span className="text-muted-foreground w-20 text-right">max {left}</span>
              <Input className="w-24" type="number" min="0" max={left} step="any" placeholder="0"
                     value={quantities[l.id] ?? ''} onChange={(e) => setQty(l.id, e.target.value)} />
            </div>
          )
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="delivered_by">Delivered by</Label>
          <Input id="delivered_by" name="delivered_by" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="delivery_address">Delivery address</Label>
          <Input id="delivery_address" name="delivery_address" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="dn_notes">Notes</Label>
        <Textarea id="dn_notes" name="notes" rows={2} />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !linesPayload.length}>
          {pending ? 'Creating…' : 'Create delivery note'}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
