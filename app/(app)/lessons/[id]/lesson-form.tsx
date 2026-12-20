'use client'

import { addLesson } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

export function LessonForm({ pathId, nextDay }: { pathId: string; nextDay: number }) {
  const [state, action, pending] = useFormAction(addLesson, { resetOnOk: true })
  return (
    <form onSubmit={action} className="mt-4 space-y-3 border-t pt-4">
      <p className="text-sm font-medium">Add lesson</p>
      <input type="hidden" name="path_id" value={pathId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="day_number">Day number</Label>
          <Input id="day_number" name="day_number" type="number" defaultValue={nextDay} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" required />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="content">Content</Label>
        <Textarea id="content" name="content" rows={4} required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="media_url">Media URL (optional)</Label>
        <Input id="media_url" name="media_url" type="url" />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Adding...' : 'Add lesson'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
