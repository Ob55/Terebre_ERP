import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { PeriodActions } from './period-actions'

const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const metadata = { title: 'Accounting Periods' }

export default async function PeriodsPage() {
  const me = await requireRole('admin')
  const supabase = await createClient()
  const { data: periods } = await supabase.from('accounting_periods')
    .select('*, profiles!accounting_periods_closed_by_fkey(full_name)')
    .order('period_year', { ascending: false }).order('period_month', { ascending: false }).limit(24)
  return (
    <div>
      <PageHeader title="Accounting Periods" description="Open and close monthly accounting periods." />
      <div className="space-y-4">
        {(periods ?? []).map((p) => (
          <Card key={p.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{MONTHS[p.period_month]} {p.period_year}</CardTitle>
              <StatusBadge status={p.status} />
            </CardHeader>
            <CardContent>
              {p.status === 'closed' && (
                <p className="text-sm text-muted-foreground">
                  Closed by {(p.profiles as unknown as { full_name: string } | null)?.full_name ?? 'unknown'}
                </p>
              )}
              <PeriodActions period={p} />
            </CardContent>
          </Card>
        ))}
        {(periods ?? []).length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No accounting periods yet. They are created automatically when you close a month.
            </CardContent>
          </Card>
        )}
        <PeriodActions period={null} />
      </div>
    </div>
  )
}
