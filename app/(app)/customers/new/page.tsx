import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { CustomerForm } from '../customer-form'

export default async function NewCustomerPage(props: PageProps<'/customers/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  return (
    <div className="max-w-3xl">
      <PageHeader title="New customer" description="Full name as the customer gives it, and the phone they pay from." />
      <Card><CardContent className="pt-6">
        <CustomerForm isAdmin={me.role === 'admin'} returnTo={sp.return_to === 'order' ? 'order' : undefined} />
      </CardContent></Card>
    </div>
  )
}
