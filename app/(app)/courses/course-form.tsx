'use client'

import { createCourse, updateCourse } from './actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage, selectClass } from '@/components/form-message'

type Course = {
  id: string; title: string; description: string | null
  price: number; duration_weeks: number; status: string; active: boolean
}

export function CourseForm({ course, canEdit = true }: { course?: Course; canEdit?: boolean }) {
  const [state, action, pending] = useFormAction(course ? updateCourse : createCourse)
  const c = course
  return (
    <form onSubmit={action} className="space-y-4">
      {c && <input type="hidden" name="id" value={c.id} />}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="title">Course title</Label><Input id="title" name="title" defaultValue={c?.title} required autoFocus={!c} /></div>
        <div className="space-y-1.5"><Label htmlFor="price">Price (Ksh)</Label><Input id="price" name="price" type="number" step="0.01" defaultValue={c?.price ?? 0} required /></div>
        <div className="space-y-1.5"><Label htmlFor="duration_weeks">Duration (weeks)</Label><Input id="duration_weeks" name="duration_weeks" type="number" defaultValue={c?.duration_weeks ?? 4} required /></div>
        {c && (
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <select id="status" name="status" defaultValue={c.status} className={selectClass}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        )}
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" rows={3} defaultValue={c?.description ?? ''} /></div>
        {c && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} /> Active</label>}
      </fieldset>
      {canEdit && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving...' : c ? 'Save changes' : 'Create course'}</Button>
          <FormMessage state={state} />
        </div>
      )}
    </form>
  )
}
