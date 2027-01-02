import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const metadata = { title: 'Payroll' }

export default async function PayrollPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('payroll_runs').select('id, period_year, period_month, total_gross, total_deductions, total_net, status').order('period_year', { ascending: false }).order('period_month', { ascending: false }).limit(1000)
  const rows: Row[] = (data ?? []).map((r) => ({
    id: r.id, _href: `/payroll/${r.id}`,
    period: `${MONTHS[r.period_month]} ${r.period_year}`,
    total_gross: r.total_gross, total_deductions: r.total_deductions, total_net: r.total_net,
    status: r.status,
  }))
  return (
    <div>
      <PageHeader title="Payroll" description="Monthly payroll runs and payslips.">
        {me.role === 'admin' && <Link href="/payroll/new" className={buttonVariants()}><Plus className="size-4" /> New payroll run</Link>}
      </PageHeader>
      <DataTable filename="payroll-runs" searchPlaceholder="Search period" rows={rows} columns={[
        { key: 'period', header: 'Period' },
        { key: 'total_gross', header: 'Gross', kind: 'money' },
        { key: 'total_deductions', header: 'Deductions', kind: 'money' },
        { key: 'total_net', header: 'Net', kind: 'money' },
        { key: 'status', header: 'Status', kind: 'status' },
      ]} />
    </div>
  )
}
