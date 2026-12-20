import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { VoucherForm } from '../voucher-form'

export const metadata = { title: 'New Voucher' }

export default async function NewVoucherPage() {
  await requireRole('admin', 'lead', 'finance')
  return (
    <div className="max-w-2xl">
      <PageHeader title="Create Gift Voucher" />
      <Card>
        <CardHeader><CardTitle>Voucher details</CardTitle></CardHeader>
        <CardContent><VoucherForm /></CardContent>
      </Card>
    </div>
  )
}
