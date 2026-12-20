import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { OfferForm } from '../offer-form'

export default async function NewOfferPage() {
  await requireRole('admin', 'lead')
  return (
    <FormShell title="New offer" description="Create a discount code for customers.">
      <OfferForm />
    </FormShell>
  )
}
