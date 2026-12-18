'use client'

import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'
import { ManualEntryFields } from '@/components/manual-entry-fields'
import { money } from '@/lib/format'
import type { ActionState } from '@/lib/types'

type Line = { id: string; description: string; qty: number; invoiced: number; unit_cost: number }

// Invoice against a PO: quantities can only go down from what is still uninvoiced. Prices come from the PO
// (Admin may correct them when entering a paper invoice).
export function SupplierInvoiceForm({ poId, lines, action: serverAction, isAdmin = false }: {
  poId: string; lines: Line[]; action: (s: ActionState, f: FormData) => Promise<ActionState>; isAdmin?: boolean
}) {
  const [state, action, pending] = useFormAction(serverAction)
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  return (
    <form onSubmit={action} className="space-y-4">
      <input type="hidden" name="po_id" value={poId} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="supplier_ref">Supplier invoice number</Label><Input id="supplier_ref" name="supplier_ref" required /></div>
        <div className="space-y-1.5"><Label htmlFor="invoice_date">Invoice date</Label><Input id="invoice_date" name="invoice_date" type="date" max={today} defaultValue={today} required /></div>
        <div className="space-y-1.5"><Label htmlFor="document">Invoice document (PDF or photo, max 4 MB)</Label><Input id="document" name="document" type="file" accept="application/pdf,image/jpeg,image/png" /></div>
      </div>
      <div className="divide-y rounded-lg border">
        {lines.map((l) => {
          const open = Math.max(0, l.qty - l.invoiced)
          return (
            <div key={l.id} className="flex flex-wrap items-center gap-4 p-3">
              <div className="min-w-60 flex-1">
                <p className="font-medium">{l.description}</p>
                <p className="text-xs text-muted-foreground">Ordered {l.qty} at {money(l.unit_cost)}{l.invoiced ? ` · already invoiced ${l.invoiced}` : ''}</p>
              </div>
              <div className="w-32 space-y-1">
                <Label htmlFor={`qty:${l.id}`} className="text-xs">Quantity</Label>
                <Input id={`qty:${l.id}`} name={`qty:${l.id}`} type="number" min="0" max={open} step="any" defaultValue={open || ''} disabled={open === 0} />
              </div>
              {isAdmin && (
                <div className="w-32 space-y-1">
                  <Label htmlFor={`cost:${l.id}`} className="text-xs">Unit cost</Label>
                  <Input id={`cost:${l.id}`} name={`cost:${l.id}`} type="number" min="0" step="0.01" defaultValue={l.unit_cost} disabled={open === 0} />
                </div>
              )}
            </div>
          )
        })}
      </div>
      {isAdmin && <ManualEntryFields isAdmin dateLabel="Booking date" />}
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Submitting…' : 'Submit invoice'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
