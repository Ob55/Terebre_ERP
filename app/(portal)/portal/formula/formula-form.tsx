'use client'

import { Loader2 } from 'lucide-react'
import { FormMessage } from '@/components/form-message'
import { field, panel, primaryBtn } from '@/components/portal'
import { useFormAction } from '@/lib/use-form-action'
import { askFormula } from './actions'

const label = 'mb-2 block text-base font-medium', area = `${field} h-auto py-3`

export function FormulaForm() {
  const [state, action, pending] = useFormAction(askFormula)
  return (
    <form onSubmit={action} className={`${panel} grid gap-6 md:grid-cols-2`}>
      <div className="md:col-span-2"><label htmlFor="description" className={label}>What do you need help with?</label><textarea id="description" name="description" required rows={3} maxLength={1000} className={area} /></div>
      <div><label htmlFor="conditions" className={label}>Conditions a doctor has diagnosed</label><textarea id="conditions" name="conditions" rows={2} maxLength={500} placeholder="None, or list them" className={area} /></div>
      <div><label htmlFor="medicines" className={label}>Medicines you take now</label><textarea id="medicines" name="medicines" rows={2} maxLength={1000} placeholder="Name, strength and how often" className={area} /></div>
      <div><label htmlFor="allergies" className={label}>Allergies</label><input id="allergies" name="allergies" maxLength={500} placeholder="Medicine, food or plants" className={field} /></div>
      <div><label htmlFor="pregnancy" className={label}>Pregnant, trying, or breastfeeding?</label>
        <select id="pregnancy" name="pregnancy" required defaultValue="" className={field}><option value="" disabled>Choose</option>{['No', 'Yes', 'Not applicable'].map((o) => <option key={o}>{o}</option>)}</select></div>
      <label className="flex items-start gap-3 text-base md:col-span-2"><input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-[#3F7A22]" /><span>Dr Githae and the Terebra care team may read these details to prepare my formula.</span></label>
      <div className="flex flex-wrap items-center gap-4 md:col-span-2"><button type="submit" disabled={pending} className={primaryBtn}>{pending && <Loader2 className="size-5 animate-spin" />}{pending ? 'Sending' : 'Send my request'}</button><FormMessage state={state} /></div>
    </form>
  )
}
