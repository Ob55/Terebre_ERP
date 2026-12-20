import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { CourseForm } from '../course-form'

export const metadata = { title: 'New Course' }

export default async function NewCoursePage() {
  await requireRole('admin', 'lead')
  return (
    <div>
      <PageHeader title="New Course" />
      <CourseForm />
    </div>
  )
}
