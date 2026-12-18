import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { SaleForm } from '@/components/process-payment'

// Full-page version of the Process payment popup (for a direct link or refresh).
export default async function NewPaymentPage() {
  await requireRole('admin', 'lead')
  return (
    <FormShell title="Process payment" description="Choose the products and quantities; the total is worked out. Then prompt the customer's phone or enter their M-Pesa code.">
      <SaleForm />
    </FormShell>
  )
}
