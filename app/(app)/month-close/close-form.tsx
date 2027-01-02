'use client'

import { useState } from 'react'
import { runChecklist, closePeriodAndSweep } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { FormMessage, selectClass } from '@/components/form-message'
import { cn } from '@/lib/utils'
import { CircleCheck, TriangleAlert } from 'lucide-react'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function monthIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

type Check = { name: string; ok: boolean; detail: string }

export function CloseForm() {
  const now = new Date()
  const [checkState, checkAction, checkPending] = useFormAction(runChecklist)
  const [closeState, closeAction, closePending] = useFormAction(closePeriodAndSweep)
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [checkedMonth, setCheckedMonth] = useState('')
  const allOk = checks?.every((c) => c.ok) ?? false

  const parsed = checkState?.ok ? (() => { try { return JSON.parse(checkState.ok) } catch { return null } })() : null
  if (parsed && parsed.month !== checkedMonth) {
    setChecks(parsed.checks)
    setCheckedMonth(parsed.month)
  }

  return (
    <div className="space-y-6">
      <form onSubmit={checkAction} className="flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-5 md:p-7">
        <div className="space-y-1.5">
          <label className="text-sm text-muted-foreground">Month</label>
          <select name="month" className={selectClass} required defaultValue={monthIso(now)}>
            {Array.from({ length: 6 }, (_, i) => {
              const d = new Date(now.getFullYear(), now.getMonth() - 2 + i, 1)
              return <option key={i} value={monthIso(d)}>{MONTHS[d.getMonth()]} {d.getFullYear()}</option>
            })}
          </select>
        </div>
        <Button type="submit" variant="outline" disabled={checkPending}>{checkPending ? 'Checking…' : 'Run pre-close checks'}</Button>
        {checkState?.error && <FormMessage state={checkState} />}
      </form>

      {checks && (
        <div className="space-y-5 rounded-2xl border bg-card p-5 md:p-7">
          <h2 className="text-xl font-semibold tracking-tight">Pre-close checklist</h2>
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {checks.map((c) => (
            <div key={c.name} className={cn('flex items-center gap-3 rounded-lg border p-3', c.ok ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50')}>
              {c.ok ? <CircleCheck className="size-5 shrink-0 text-green-700" /> : <TriangleAlert className="size-5 shrink-0 text-amber-700" />}
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="text-sm text-muted-foreground">{c.detail}</p>
              </div>
            </div>
          ))}
          </div>
          <form onSubmit={closeAction} className="pt-2">
            <input type="hidden" name="month" value={checkedMonth} />
            <div className="flex items-center gap-4">
              <Button type="submit" variant={allOk ? 'default' : 'destructive'} disabled={closePending}>
                {closePending ? 'Closing…' : allOk ? 'Close period and sweep floats' : 'Close anyway (items outstanding)'}
              </Button>
              <FormMessage state={closeState} />
            </div>
            {!allOk && <p className="mt-2 text-xs text-amber-700">Some checks failed. You can still close the period, but outstanding items will be carried forward.</p>}
          </form>
        </div>
      )}
    </div>
  )
}
