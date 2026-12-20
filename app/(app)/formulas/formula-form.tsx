'use client'

import { createFormula, updateFormula } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

type Formula = {
  id: string; name: string; code: string; description: string | null
  licence_holder: string | null; licence_terms: string | null; royalty_rate: number
  restricted: boolean; preparation_method: string | null; status: string
}

export function FormulaForm({ formula, canEdit = true }: { formula?: Formula; canEdit?: boolean }) {
  const [state, action, pending] = useFormAction(formula ? updateFormula : createFormula)
  const f = formula
  return (
    <form onSubmit={action} className="space-y-4">
      {f && <input type="hidden" name="id" value={f.id} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="name">Formula name</Label><Input id="name" name="name" defaultValue={f?.name} required autoFocus={!f} /></div>
        <div className="space-y-1.5"><Label htmlFor="code">Code</Label><Input id="code" name="code" defaultValue={f?.code} required /></div>
        <div className="space-y-1.5"><Label htmlFor="licence_holder">Licence holder</Label><Input id="licence_holder" name="licence_holder" defaultValue={f?.licence_holder ?? 'Dr Githae'} /></div>
        <div className="space-y-1.5"><Label htmlFor="royalty_rate">Royalty rate (%)</Label><Input id="royalty_rate" name="royalty_rate" type="number" step="0.01" defaultValue={f?.royalty_rate ?? 0} /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="licence_terms">Licence terms</Label><Textarea id="licence_terms" name="licence_terms" rows={2} defaultValue={f?.licence_terms ?? ''} /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" rows={2} defaultValue={f?.description ?? ''} /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="preparation_method">Preparation method</Label><Textarea id="preparation_method" name="preparation_method" rows={3} defaultValue={f?.preparation_method ?? ''} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="restricted" defaultChecked={f?.restricted ?? true} /> Restricted formula</label>
        {f && (
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <select id="status" name="status" defaultValue={f.status} className={selectClass}>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="pending_approval">Pending approval</option>
            </select>
          </div>
        )}
      </fieldset>
      {canEdit && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : f ? 'Save changes' : 'Create formula'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
