'use client'

import { useState } from 'react'
import { matchPayment, unmatchPayment } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { money } from '@/lib/format'

type Option = { value: string; label: string; hint?: string }

export function MatchForm({ paymentId, suggestions, invoices, customers }: {
  paymentId: string; suggestions: (Option & { why: string })[]; invoices: Option[]; customers: Option[]
}) {
  const [state, action, pending] = useFormAction(matchPayment)
  const [target, setTarget] = useState(suggestions[0]?.value ?? '')
  const isSuggestion = suggestions.some((s) => s.value === target)
  return (
    <form onSubmit={action} className="space-y-4">
      <input type="hidden" name="payment_id" value={paymentId} />
      <input type="hidden" name="target" value={target} />
      {suggestions.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Likely matches</legend>
          {suggestions.map((s) => (
            <label key={s.value} className="flex items-start gap-2 rounded-lg border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent/50">
              <input type="radio" name="pick" checked={target === s.value} onChange={() => setTarget(s.value)} className="mt-1" />
              <span><span className="font-medium">{s.label}</span><span className="block text-xs text-muted-foreground">{s.why}</span></span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="any_invoice">{suggestions.length ? 'Or any open invoice' : 'Open invoice'}</Label>
          <select id="any_invoice" className={selectClass} value={!isSuggestion && target.startsWith('inv:') ? target : ''}
                  onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose…</option>
            {invoices.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="as_credit">Or hold as credit for a customer</Label>
          <select id="as_credit" className={selectClass} value={target.startsWith('cus:') ? target : ''}
                  onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose…</option>
            {customers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">If you are not sure, call the customer before matching (SOP 3). Any amount above the invoice balance becomes credit.</p>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending || !target}>{pending ? 'Matching…' : 'Match payment'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}

export function UnmatchForm({ paymentId, amount }: { paymentId: string; amount: number }) {
  const [state, action, pending] = useFormAction(unmatchPayment)
  return (
    <form onSubmit={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="payment_id" value={paymentId} />
      <div className="min-w-64 flex-1 space-y-1.5">
        <Label htmlFor="unmatch_reason">Undo this match ({money(amount)}). Reason</Label>
        <Input id="unmatch_reason" name="reason" required />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? 'Undoing…' : 'Unmatch'}</Button>
      <FormMessage state={state} />
    </form>
  )
}
