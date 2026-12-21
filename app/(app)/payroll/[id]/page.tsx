import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { PayrollActions } from './payroll-actions'

const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export default async function PayrollDetailPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: run }, { data: slips }, { data: staff }] = await Promise.all([
    supabase.from('payroll_runs').select('id, period_month, period_year, total_gross, total_deductions, total_net, status').eq('id', id).maybeSingle(),
    supabase.from('payslips').select('*, profiles!payslips_staff_id_fkey(full_name)').eq('payroll_id', id).order('created_at'),
    supabase.from('profiles').select('id, full_name').eq('active', true).order('full_name'),
  ])
  if (!run) notFound()
  const period = `${MONTHS[run.period_month]} ${run.period_year}`
  const rows: Row[] = (slips ?? []).map((s) => ({
    id: s.id,
    staff: (s.profiles as unknown as { full_name: string } | null)?.full_name ?? '',
    basic: s.basic_salary, gross: s.gross_pay,
    nhif: s.nhif, nssf: s.nssf, paye: s.paye, housing: s.housing_levy,
    net: s.net_pay, status: s.status,
  }))
  return (
    <div className="space-y-6">
      <PageHeader title={`Payroll: ${period}`}>
        <StatusBadge status={run.status} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Total gross</p><p className="text-2xl font-semibold tabular-nums">{money(run.total_gross)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Total deductions</p><p className="text-2xl font-semibold tabular-nums">{money(run.total_deductions)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Total net</p><p className="text-2xl font-semibold tabular-nums">{money(run.total_net)}</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Payslips ({(slips ?? []).length})</CardTitle></CardHeader>
        <CardContent>
          <DataTable filename={`payroll-${period}`} searchPlaceholder="Search staff" rows={rows} columns={[
            { key: 'staff', header: 'Staff' }, { key: 'basic', header: 'Basic', kind: 'money' },
            { key: 'gross', header: 'Gross', kind: 'money' },
            { key: 'nhif', header: 'NHIF', kind: 'money' }, { key: 'nssf', header: 'NSSF', kind: 'money' },
            { key: 'paye', header: 'PAYE', kind: 'money' }, { key: 'housing', header: 'Housing Levy', kind: 'money' },
            { key: 'net', header: 'Net', kind: 'money' }, { key: 'status', header: 'Status', kind: 'status' },
          ]} />
        </CardContent>
      </Card>
      <PayrollActions run={run} staff={staff ?? []} role={me.role} />
    </div>
  )
}
