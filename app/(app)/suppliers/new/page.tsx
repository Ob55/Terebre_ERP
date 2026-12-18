import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { SupplierForm } from '../supplier-form'

export default async function NewSupplierPage() {
  await requireRole('admin', 'lead')
  return (
    <FormShell title="New supplier" description="Who you buy from: POs and payment advice go to their email.">
      <SupplierForm />
    </FormShell>
  )
}
