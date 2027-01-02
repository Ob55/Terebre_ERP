import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { ImportForm } from './import-form'

export default async function ImportPage() {
  await requireRole('admin')
  return (
    <div className="form-wide space-y-4">
      <PageHeader title="Import opening balances" description="For go-live: bring in customers, unpaid invoices, stock counts and supplier balances from the old records." />
      <Card><CardContent className="pt-6"><ImportForm /></CardContent></Card>
      <p className="max-w-[90ch] text-[15px] text-muted-foreground">
        Import customers first, then their invoices (match by customer number or phone). Every row is checked first; if any row has a problem, nothing is saved.
        Imported records are marked as manual entries with the reason &quot;Opening import&quot; (balances: &quot;Opening balance&quot;) and appear in the audit log.
      </p>
    </div>
  )
}
