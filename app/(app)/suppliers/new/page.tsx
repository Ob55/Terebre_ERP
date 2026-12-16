import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { SupplierForm } from '../supplier-form'

export default async function NewSupplierPage() {
  await requireRole('admin', 'lead')
  return (
    <div className="max-w-3xl">
      <PageHeader title="New supplier" />
      <Card><CardContent className="pt-6"><SupplierForm /></CardContent></Card>
    </div>
  )
}
