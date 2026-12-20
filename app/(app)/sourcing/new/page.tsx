import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { LotForm } from '../lot-form'

export const metadata = { title: 'New Herb Lot' }

export default async function NewLotPage() {
  await requireRole('admin', 'lead')
  return (
    <div>
      <PageHeader title="New Herb Lot" />
      <LotForm />
    </div>
  )
}
