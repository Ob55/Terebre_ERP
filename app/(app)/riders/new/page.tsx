import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { RiderForm } from '../rider-form'

export default async function NewRiderPage() {
  await requireRole('admin', 'lead')
  return (
    <FormShell title="New rider" description="Add a delivery rider or courier.">
      <RiderForm />
    </FormShell>
  )
}
