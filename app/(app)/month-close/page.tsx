import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { CloseForm } from './close-form'

export const metadata = { title: 'Month Close' }

export default async function MonthClosePage() {
  await requireRole('admin')
  return (
    <div className="max-w-2xl">
      <PageHeader title="Month-End Close" description="Run pre-close checks, close the accounting period and sweep staff floats." />
      <CloseForm />
    </div>
  )
}
