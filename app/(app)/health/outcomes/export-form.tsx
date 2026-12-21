'use client'

import { useFormAction } from '@/lib/use-form-action'
import { exportOutcomes } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function ExportForm() {
  const [state, action, pending] = useFormAction(exportOutcomes)
  return (
    <Card>
      <CardHeader><CardTitle>New export</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={action} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="study_name">Study name</Label>
              <Input id="study_name" name="study_name" required placeholder="e.g. Terebra Wellness 2026" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="partner">Research partner</Label>
              <Input id="partner" name="partner" placeholder="e.g. KEMRI" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ethics_ref">Ethics approval reference</Label>
              <Input id="ethics_ref" name="ethics_ref" placeholder="e.g. KEMRI/SERU/0042/2026" />
            </div>
          </div>
          <Button type="submit" disabled={pending}>{pending ? 'Exporting...' : 'Export de-identified data'}</Button>
          {state && 'error' in state && <p className="text-sm text-destructive">{state.error}</p>}
          {state && 'ok' in state && <p className="text-sm text-primary">{state.ok}</p>}
        </form>
      </CardContent>
    </Card>
  )
}
