'use client'

import { useActionState, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { saveMix } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

export type Mix = {
  id?: string; name: string; customer_id: string | null; recipe_text: string | null
  recipe_lines: { ingredient: string; qty: string; unit: string }[]; formulator: string
  default_price: number | null; active: boolean
}

export function MixForm({ mix, customers, canEdit, defaultCustomer }: {
  mix?: Mix; customers: { id: string; label: string }[]; canEdit: boolean; defaultCustomer?: string
}) {
  const [state, action, pending] = useActionState(saveMix, null)
  const [lines, setLines] = useState(mix?.recipe_lines?.length ? mix.recipe_lines : [{ ingredient: '', qty: '', unit: 'g' }])
  return (
    <form action={action} className="space-y-4">
      {mix?.id && <input type="hidden" name="id" value={mix.id} />}
      <fieldset disabled={!canEdit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="name">Mix name</Label><Input id="name" name="name" defaultValue={mix?.name} required /></div>
          <div className="space-y-1.5">
            <Label htmlFor="customer_id">Made for</Label>
            <select id="customer_id" name="customer_id" defaultValue={mix?.customer_id ?? defaultCustomer ?? ''} className={selectClass}>
              <option value="">Any customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="default_price">Usual price per unit (KES)</Label><Input id="default_price" name="default_price" type="number" step="0.01" min="0" defaultValue={mix?.default_price ?? ''} /></div>
          <div className="space-y-1.5"><Label htmlFor="formulator">Formulated by</Label><Input id="formulator" name="formulator" defaultValue={mix?.formulator ?? 'Dr. Jack Githae'} /></div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="recipe_text">Formulation notes</Label>
          <Textarea id="recipe_text" name="recipe_text" rows={3} defaultValue={mix?.recipe_text ?? ''} placeholder="Ingredients, proportions, pack size, instructions for Githae’s team" />
        </div>
        <div className="space-y-2">
          <Label>Ingredients (optional)</Label>
          {lines.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Input name="ing_name" aria-label="Ingredient" placeholder="Ingredient" defaultValue={l.ingredient} className="flex-1" />
              <Input name="ing_qty" aria-label="Quantity" placeholder="Qty" defaultValue={l.qty} className="w-24" />
              <Input name="ing_unit" aria-label="Unit" placeholder="Unit" defaultValue={l.unit} className="w-20" />
              <Button type="button" variant="ghost" size="icon" aria-label="Remove ingredient"
                      onClick={() => setLines(lines.filter((_, j) => j !== i))}><X /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setLines([...lines, { ingredient: '', qty: '', unit: 'g' }])}>
            <Plus /> Ingredient
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={mix?.active ?? true} /> Active</label>
      </fieldset>
      {canEdit && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : mix?.id ? 'Save changes' : 'Create mix'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
