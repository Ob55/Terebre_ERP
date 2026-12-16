import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'

type Dash = {
  sales_week: number; sales_month: number; cash_week: number; cash_month: number
  receivables: number; receivables_overdue: number; owed_to_suppliers: number
  low_stock_count: number; unmatched_payments: number; open_pos: Record<string, number>
}

function Stat({ label, value, tone, href }: { label: string; value: string; tone?: 'warn'; href?: string }) {
  const card = (
    <Card className={href ? 'h-full transition-colors hover:border-foreground/30' : 'h-full'}>
      <CardContent className="pt-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone === 'warn' ? 'text-destructive' : ''}`}>{value}</p>
      </CardContent>
    </Card>
  )
  return href ? <Link href={href} className="block">{card}</Link> : card
}

export default async function DashboardPage() {
  const profile = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('v_dashboard').select('*').single()
  const d = (data ?? {}) as Dash
  const openPos = Object.entries(d.open_pos ?? {})

  return (
    <div className="space-y-6">
      <PageHeader title={`Hello, ${profile.full_name.split(' ')[0] || 'there'}`} description="Today at Terebra Agri Services." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat href="/invoices" label="Sales this week" value={money(d.sales_week)} />
        <Stat href="/reports?tab=sales" label="Sales this month" value={money(d.sales_month)} />
        <Stat href="/payments" label="Cash collected this week" value={money(d.cash_week)} />
        <Stat href="/reports?tab=collections" label="Cash collected this month" value={money(d.cash_month)} />
        <Stat href="/reports?tab=receivables" label="Outstanding receivables" value={money(d.receivables)} />
        <Stat href="/invoices?status=overdue" label="Overdue receivables" value={money(d.receivables_overdue)} tone={Number(d.receivables_overdue) > 0 ? 'warn' : undefined} />
        <Stat href="/reports?tab=payables" label="Owed to suppliers" value={money(d.owed_to_suppliers)} />
        <Stat href="/payments?tab=unmatched" label="Unmatched payments" value={String(d.unmatched_payments ?? 0)} tone={Number(d.unmatched_payments) > 0 ? 'warn' : undefined} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <p className="mb-2 font-medium">Open purchase orders</p>
            {openPos.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
              <ul className="space-y-1 text-sm">
                {openPos.map(([status, n]) => (
                  <li key={status}><Link href="/purchase-orders" className="flex justify-between capitalize hover:underline"><span>{status.replace('_', ' ')}</span><span className="tabular-nums">{n}</span></Link></li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Stat href="/inventory" label="Products at or below low-stock level" value={String(d.low_stock_count ?? 0)} tone={Number(d.low_stock_count) > 0 ? 'warn' : undefined} />
      </div>
    </div>
  )
}
