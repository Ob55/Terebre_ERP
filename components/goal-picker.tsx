'use client'

import { Check } from 'lucide-react'
import { GOALS } from '@/lib/goals'
import { field } from '@/components/portal'
import { cn } from '@/lib/utils'

/** The goal tiles: on the public start page and as the first question in the portal. */
export function GoalPicker({ goals, other, onGoals, onOther }: { goals: string[]; other: string; onGoals: (g: string[]) => void; onOther: (o: string) => void }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {GOALS.map((g) => {
          const on = goals.includes(g.label)
          return (
            <label key={g.label} className={cn('flex w-full cursor-pointer items-start gap-4 rounded-2xl border bg-card p-5 text-left transition-colors has-focus-visible:ring-2 has-focus-visible:ring-[#4A8C2A]', on ? 'border-[#4A8C2A] bg-accent' : 'hover:bg-muted/60')}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onGoals(on ? goals.filter((x) => x !== g.label) : [...goals, g.label])} />
              <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{g.label}</span><span className="block text-base text-muted-foreground">{g.desc}</span></span>
              <span aria-hidden className={cn('mt-1 grid size-6 shrink-0 place-items-center rounded-full border', on ? 'border-[#4A8C2A] bg-[#4A8C2A] text-white' : 'border-border')}>{on && <Check className="size-4" />}</span>
            </label>
          )
        })}
      </div>
      <div><label htmlFor="otherGoal" className="mb-2 block text-base font-medium">Something else? Tell us.</label><input id="otherGoal" maxLength={100} value={other} onChange={(e) => onOther(e.target.value)} className={field} /></div>
    </>
  )
}
