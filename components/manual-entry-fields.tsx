'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Admin-only: mark a record as a manual / backdated entry with a required reason.
export function ManualEntryFields({ isAdmin, dateLabel = 'Transaction date' }: { isAdmin: boolean; dateLabel?: string }) {
  const [on, setOn] = useState(false)
  if (!isAdmin) return null
  return (
    <fieldset className="rounded-lg border border-dashed p-3 space-y-3">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="is_manual" checked={on} onChange={(e) => setOn(e.target.checked)} />
        Manual entry (Admin)
      </label>
      {on && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="txn_date">{dateLabel}</Label>
            <Input id="txn_date" name="txn_date" type="date" required max={new Date().toISOString().slice(0, 10)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manual_reason">Reason or reference</Label>
            <Input id="manual_reason" name="manual_reason" required placeholder="e.g. Opening balance from ledger" />
          </div>
        </div>
      )}
    </fieldset>
  )
}
