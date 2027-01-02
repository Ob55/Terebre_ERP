import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent } from '@/components/ui/card'
import { ForecastActions } from './forecast-actions'

const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const metadata = { title: 'Demand Forecast' }

export default async function ForecastsPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('demand_forecasts')
    .select('*, products(name)')
    .order('forecast_year', { ascending: false }).order('forecast_month', { ascending: false })
    .limit(1000)
  const rows: Row[] = (data ?? []).map((f) => ({
    id: f.id,
    product: (f.products as unknown as { name: string } | null)?.name ?? '',
    period: `${MONTHS[f.forecast_month]} ${f.forecast_year}`,
    avg_monthly: f.avg_monthly_sales,
    predicted: f.predicted_qty,
    suggested_po: f.suggested_po_qty,
    confidence: f.confidence ? `${f.confidence}%` : '',
  }))
  return (
    <div>
      <PageHeader title="Demand Forecast" description="Suggested purchase quantities based on recent sales history." />
      <Card className="mb-4">
        <CardContent className="pt-6">
          <ForecastActions />
        </CardContent>
      </Card>
      <DataTable filename="demand-forecast" searchPlaceholder="Search product" rows={rows} columns={[
        { key: 'product', header: 'Product' }, { key: 'period', header: 'Period' },
        { key: 'avg_monthly', header: 'Avg monthly', kind: 'number' },
        { key: 'predicted', header: 'Predicted', kind: 'number' },
        { key: 'suggested_po', header: 'Suggested PO qty', kind: 'number' },
        { key: 'confidence', header: 'Confidence' },
      ]} />
    </div>
  )
}
