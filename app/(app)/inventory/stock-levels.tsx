'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PackagePlus } from 'lucide-react'
import { addStock } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { DataTable, type Column, type Row } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

// Stock levels with an "Add stock" button on each row (Admin).
export function StockLevels({ rows, columns, canAdd }: { rows: Row[]; columns: Column[]; canAdd: boolean }) {
  return (
    <DataTable filename="stock-levels" searchPlaceholder="Search product or SKU" rows={rows} columns={columns}
      rowAction={canAdd ? (r) => <AddStock id={String(r.id)} name={`${r.name}${r.pack ? ` (${r.pack})` : ''}`} onHand={Number(r.on_hand)} /> : undefined} />
  )
}

function AddStock({ id, name, onHand }: { id: string; name: string; onHand: number }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}><PackagePlus /> Add stock</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-6 sm:max-w-md">
          {open && <AddStockForm id={id} name={name} onHand={onHand} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function AddStockForm({ id, name, onHand, onDone }: { id: string; name: string; onHand: number; onDone: () => void }) {
  const router = useRouter()
  const [state, action, pending] = useFormAction(async (prev: Parameters<typeof addStock>[0], f: FormData) => {
    const r = await addStock(prev, f)
    if (r?.ok) { router.refresh(); onDone() }
    return r
  })
  const [qty, setQty] = useState('')
  const n = Number(qty) > 0 ? Number(qty) : 0
  return (
    <form onSubmit={action} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="text-lg">Add stock</DialogTitle>
        <DialogDescription>{name}</DialogDescription>
      </DialogHeader>
      <input type="hidden" name="product_id" value={id} />
      <div className="space-y-1.5">
        <Label htmlFor="add_qty">Quantity to add</Label>
        <Input id="add_qty" name="qty" type="number" min="1" step="any" required autoFocus value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="add_note">Note (optional)</Label>
        <Input id="add_note" name="note" placeholder="e.g. Batch from Dr. Githae, 18 Dec" />
      </div>
      <div className="flex justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
        <span className="text-muted-foreground">On hand now {onHand.toLocaleString()}</span>
        <span className="font-medium">After adding {(onHand + n).toLocaleString()}</span>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Adding…' : 'Add stock'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
