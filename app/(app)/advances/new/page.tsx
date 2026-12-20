import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { AdvanceForm } from '../advance-form'

export default async function NewAdvancePage() {
  await requireRole('admin', 'lead')
  return (
    <FormShell title="Request advance" description="Request a cash advance. Admin must approve before disbursement.">
      <AdvanceForm />
    </FormShell>
  )
}
