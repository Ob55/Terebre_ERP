import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { FormulaForm } from '../formula-form'

export const metadata = { title: 'New Formula' }

export default async function NewFormulaPage() {
  await requireRole('admin', 'lead')
  return (
    <div>
      <PageHeader title="New Formula" />
      <FormulaForm />
    </div>
  )
}
