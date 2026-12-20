'use client'

import { createLot, updateLot } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'

type Lot = {
  id: string; lot_no: string; herb_name: string; farm_name: string | null
  farm_location: string | null; plot_reference: string | null
  harvest_date: string | null; dried_date: string | null
  qty_kg: number | null; supplier_id: string | null; organic_certified: boolean
}

export function LotForm({ lot, canEdit = true }: { lot?: Lot; canEdit?: boolean }) {
  const [state, action, pending] = useFormAction(lot ? updateLot : createLot)
  const l = lot
  return (
    <form onSubmit={action} className="space-y-4">
      {l && <input type="hidden" name="id" value={l.id} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="lot_no">Lot number</Label><Input id="lot_no" name="lot_no" defaultValue={l?.lot_no} required autoFocus={!l} /></div>
        <div className="space-y-1.5"><Label htmlFor="herb_name">Herb name</Label><Input id="herb_name" name="herb_name" defaultValue={l?.herb_name} required /></div>
        <div className="space-y-1.5"><Label htmlFor="farm_name">Farm name</Label><Input id="farm_name" name="farm_name" defaultValue={l?.farm_name ?? ''} /></div>
        <div className="space-y-1.5"><Label htmlFor="farm_location">Farm location</Label><Input id="farm_location" name="farm_location" defaultValue={l?.farm_location ?? ''} /></div>
        <div className="space-y-1.5"><Label htmlFor="plot_reference">Plot reference</Label><Input id="plot_reference" name="plot_reference" defaultValue={l?.plot_reference ?? ''} /></div>
        <div className="space-y-1.5"><Label htmlFor="qty_kg">Quantity (kg)</Label><Input id="qty_kg" name="qty_kg" type="number" step="0.01" defaultValue={l?.qty_kg ?? ''} /></div>
        <div className="space-y-1.5"><Label htmlFor="harvest_date">Harvest date</Label><Input id="harvest_date" name="harvest_date" type="date" defaultValue={l?.harvest_date ?? ''} /></div>
        <div className="space-y-1.5"><Label htmlFor="dried_date">Dried date</Label><Input id="dried_date" name="dried_date" type="date" defaultValue={l?.dried_date ?? ''} /></div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="organic_certified" defaultChecked={l?.organic_certified} /> Organic certified</label>
      </fieldset>
      {canEdit && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : l ? 'Save changes' : 'Create lot'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
