import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent } from '@/components/ui/card'
import { ExportForm } from './export-form'

export const metadata = { title: 'Outcomes Registry' }

export default async function OutcomesPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const [{ data: exports }, { count: eligibleCount }] = await Promise.all([
    supabase.from('outcomes_exports').select('*, profiles!outcomes_exports_exported_by_fkey(full_name)').order('exported_at', { ascending: false }),
    supabase.from('health_profiles').select('id', { count: 'exact', head: true }).eq('improvement_consent', true),
  ])

  const rows: Row[] = (exports ?? []).map((e) => ({
    id: e.id,
    study: e.study_name,
    partner: e.partner ?? '-',
    ethics_ref: e.ethics_ref ?? '-',
    records: String(e.record_count),
    exported_by: (e.profiles as unknown as { full_name: string } | null)?.full_name ?? '-',
    date: dateTime(e.exported_at),
  }))

  return (
    <div className="space-y-4">
      <PageHeader title="Outcomes Registry" back="/health" description="De-identified outcome data for approved studies. Members must have given improvement consent." />
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">Eligible profiles (with improvement consent)</p>
          <p className="text-2xl font-semibold tabular-nums">{eligibleCount ?? 0}</p>
        </CardContent>
      </Card>
      <ExportForm />
      {rows.length > 0 && (
        <DataTable
          filename="outcomes-exports"
          rows={rows}
          columns={[
            { key: 'study', header: 'Study' },
            { key: 'partner', header: 'Partner' },
            { key: 'ethics_ref', header: 'Ethics ref' },
            { key: 'records', header: 'Records', kind: 'number' },
            { key: 'exported_by', header: 'Exported by' },
            { key: 'date', header: 'Date' },
          ]}
        />
      )}
    </div>
  )
}
