import { requireRole } from '@/lib/auth'
import { FormShell } from '@/components/form-shell'
import { CustomerForm } from '../customer-form'

export default async function NewCustomerPage(props: PageProps<'/customers/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  return (
    <FormShell title="New customer" description="Full name as the customer gives it, and the phone they pay from.">
      <CustomerForm isAdmin={me.role === 'admin'} returnTo={sp.return_to === 'order' ? 'order' : undefined} />
    </FormShell>
  )
}
