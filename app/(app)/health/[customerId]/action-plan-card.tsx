'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useFormAction } from '@/lib/use-form-action'
import { FormMessage } from '@/components/form-message'
import { StatusBadge } from '@/components/status-badge'
import { createActionPlan } from '../actions'

type Plan = {
  id: string; title: string; goals: string[]; diet_guidance: string | null
  exercise: string | null; review_date: string | null; status: string
}

export function ActionPlanCard({ customerId, plans, canEdit }: {
  customerId: string; plans: Plan[]; canEdit: boolean
}) {
  const [state, action, pending] = useFormAction(createActionPlan)
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-card p-5 shadow-[0_1px_2px_rgba(17,23,20,0.04)]">
      <h2 className="text-base font-semibold mb-3">Action Plans</h2>
      {plans.length > 0 ? (
        <ul className="divide-y text-sm">
          {plans.map((p) => (
            <li key={p.id} className="py-3">
              <div className="flex items-center gap-2 mb-1">
                <p className="font-medium">{p.title}</p>
                <StatusBadge status={p.status} />
              </div>
              {(p.goals ?? []).length > 0 && (
                <ul className="ml-4 mt-1 space-y-0.5 list-disc text-muted-foreground">
                  {p.goals.map((g, i) => <li key={i}>{g}</li>)}
                </ul>
              )}
              {p.diet_guidance && <p className="mt-1 text-muted-foreground">Diet: {p.diet_guidance}</p>}
              {p.exercise && <p className="text-muted-foreground">Exercise: {p.exercise}</p>}
              {p.review_date && <p className="text-xs text-muted-foreground mt-1">Review by: {p.review_date}</p>}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground mb-3">No action plans yet.</p>}
      {canEdit && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-primary">Create action plan</summary>
          <form onSubmit={action} className="mt-3 space-y-3">
            <input type="hidden" name="customer_id" value={customerId} />
            <div className="space-y-1.5">
              <Label htmlFor="plan_title">Title</Label>
              <Input id="plan_title" name="title" required placeholder="e.g. Blood sugar management plan" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goals">Goals (one per line)</Label>
              <Textarea id="goals" name="goals" rows={3} placeholder="Reduce HbA1c to under 7%&#10;Walk 30 mins daily&#10;Cut refined sugar" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="diet">Diet guidance</Label>
                <Textarea id="diet" name="diet_guidance" rows={2} placeholder="Increase fibre, reduce white carbs..." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exercise">Exercise</Label>
                <Textarea id="exercise" name="exercise" rows={2} placeholder="30 min walk daily, stretching..." />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="review_date">Review date</Label>
              <Input id="review_date" name="review_date" type="date" />
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={pending} size="sm">{pending ? 'Creating...' : 'Create plan'}</Button>
              <FormMessage state={state} />
            </div>
          </form>
        </details>
      )}
    </div>
  )
}
