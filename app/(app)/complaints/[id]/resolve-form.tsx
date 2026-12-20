'use client'

import { resolveComplaint } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

export function ResolveForm({ id }: { id: string }) {
  const [state, action, pending] = useFormAction(resolveComplaint)
  return (
    <form onSubmit={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <div className="space-y-1.5">
        <Label htmlFor="resolution">How was this resolved?</Label>
        <Textarea id="resolution" name="resolution" rows={3} required />
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? 'Resolving...' : 'Mark resolved'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
