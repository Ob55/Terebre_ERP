'use client'

import { addCourseLesson } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FormMessage } from '@/components/form-message'

export function CourseLessonForm({ courseId, nextWeek }: { courseId: string; nextWeek: number }) {
  const [state, action, pending] = useFormAction(addCourseLesson, { resetOnOk: true })
  return (
    <form onSubmit={action} className="mt-4 space-y-3 border-t pt-4">
      <p className="text-sm font-medium">Add lesson</p>
      <input type="hidden" name="course_id" value={courseId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="week_number">Week number</Label>
          <Input id="week_number" name="week_number" type="number" defaultValue={nextWeek} required />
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
        <Label htmlFor="video_url">Video URL (optional)</Label>
        <Input id="video_url" name="video_url" type="url" />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Adding...' : 'Add lesson'}</Button>
        <FormMessage state={state} />
      </div>
    </form>
  )
}
