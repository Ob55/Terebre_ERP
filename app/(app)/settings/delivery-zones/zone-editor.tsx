'use client'

import { useState } from 'react'
import { saveZone } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/form-message'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type Zone = { id: string; name: string; fee: number; estimated_days: number; active: boolean }

export function ZoneEditor({ zones }: { zones: Zone[] }) {
  const [state, action, pending] = useFormAction(saveZone)
  return (
    <div className="space-y-4">
      <div className="divide-y rounded-lg border">
        {zones.map((z) => (
          <form key={z.id} onSubmit={action} className="flex flex-wrap items-end gap-3 p-4">
            <input type="hidden" name="id" value={z.id} />
            <div className="flex-1 space-y-1">
              <Label>Zone name</Label>
              <Input name="name" defaultValue={z.name} required />
            </div>
            <div className="w-28 space-y-1">
              <Label>Fee (Ksh)</Label>
              <Input name="fee" type="number" min={0} step="0.01" defaultValue={z.fee} />
            </div>
            <div className="w-28 space-y-1">
              <Label>Est. days</Label>
              <Input name="estimated_days" type="number" min={1} defaultValue={z.estimated_days} />
            </div>
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="active" defaultChecked={z.active} /> Active
            </label>
            <Button type="submit" variant="outline" size="sm" disabled={pending}>Save</Button>
          </form>
        ))}
        {zones.length === 0 && <p className="p-4 text-sm text-muted-foreground">No delivery zones yet.</p>}
      </div>
      <Card>
        <CardHeader><CardTitle>Add zone</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={action} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 space-y-1">
              <Label>Zone name</Label>
              <Input name="name" required placeholder="e.g. Nairobi CBD" />
            </div>
            <div className="w-28 space-y-1">
              <Label>Fee (Ksh)</Label>
              <Input name="fee" type="number" min={0} step="0.01" defaultValue={0} />
            </div>
            <div className="w-28 space-y-1">
              <Label>Est. days</Label>
              <Input name="estimated_days" type="number" min={1} defaultValue={1} />
            </div>
            <Button type="submit" disabled={pending}>{pending ? 'Adding...' : 'Add zone'}</Button>
            <FormMessage state={state} />
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
