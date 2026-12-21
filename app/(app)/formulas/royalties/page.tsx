import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata = { title: 'Royalty Statements' }

export default async function RoyaltiesPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const { data } = await supabase.from('royalty_statements')
    .select('id, period_start, period_end, total_sales, royalty_rate, royalty_amount, status')
    .order('period_end', { ascending: false })

  const rows: Row[] = (data ?? []).map((r) => ({
    id: r.id,
    period: `${date(r.period_start)} to ${date(r.period_end)}`,
    total_sales: money(r.total_sales),
    royalty_rate: `${(Number(r.royalty_rate) * 100).toFixed(1)}%`,
    royalty_amount: money(r.royalty_amount),
    status: r.status,
  }))

  const totalOwed = (data ?? []).filter((r) => r.status !== 'paid').reduce((s, r) => s + Number(r.royalty_amount), 0)

  return (
    <div className="space-y-4">
      <PageHeader title="Formula Royalties" back="/formulas" description="Quarterly royalty statements for Dr. Githae's formula licensing." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Total statements</p><p className="text-2xl font-semibold tabular-nums">{data?.length ?? 0}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Outstanding royalties</p><p className="text-2xl font-semibold tabular-nums">{money(totalOwed)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Last period</p><p className="text-2xl font-semibold tabular-nums">{data?.[0] ? date(data[0].period_end) : 'None'}</p></CardContent></Card>
      </div>
      <DataTable
        filename="royalty-statements"
        rows={rows}
        columns={[
          { key: 'period', header: 'Period' },
          { key: 'total_sales', header: 'Sales', kind: 'money' },
          { key: 'royalty_rate', header: 'Rate' },
          { key: 'royalty_amount', header: 'Royalty', kind: 'money' },
          { key: 'status', header: 'Status', kind: 'status' },
        ]}
      />
    </div>
  )
}
