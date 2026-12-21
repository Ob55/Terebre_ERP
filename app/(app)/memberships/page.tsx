import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { money, date } from '@/lib/format'
import { DataTable, type Row } from '@/components/data-table'

export const metadata = { title: 'Memberships' }

export default async function MembershipsPage() {
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()

  const [{ data: tiers }, { data: memberships }] = await Promise.all([
    supabase.from('membership_tiers').select('id, name, description, price, term_months, lab_panels_included, consultations_included, member_discount_pct, coach_access, sort_order').order('sort_order'),
    supabase.from('memberships')
      .select('id, start_date, end_date, status, lab_panels_used, consultations_used, customers(full_name), membership_tiers(name)')
      .order('created_at', { ascending: false }).limit(500),
  ])

  const rows: Row[] = (memberships ?? []).map((m) => ({
    id: m.id,
    customer: (m.customers as unknown as { full_name: string } | null)?.full_name ?? '-',
    tier: (m.membership_tiers as unknown as { name: string } | null)?.name ?? '-',
    start: date(m.start_date),
    end: date(m.end_date),
    status: m.status,
    labs_used: `${m.lab_panels_used}`,
    consults_used: `${m.consultations_used}`,
  }))

  return (
    <div>
      <PageHeader title="Memberships" description="Manage membership tiers and member enrolments." />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {(tiers ?? []).map((t) => (
          <Card key={t.id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                {t.name}
                <span className="text-lg font-bold text-primary">{money(t.price)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              {t.description && <p className="text-muted-foreground">{t.description}</p>}
              <p>{t.term_months} month term</p>
              <p>{t.lab_panels_included} lab panel{t.lab_panels_included !== 1 ? 's' : ''} included</p>
              <p>{t.consultations_included} consultation{t.consultations_included !== 1 ? 's' : ''} included</p>
              {t.member_discount_pct > 0 && <p>{t.member_discount_pct}% member discount</p>}
              {t.coach_access && <p className="text-green-600">Health coach access</p>}
            </CardContent>
          </Card>
        ))}
        {(tiers ?? []).length === 0 && (
          <Card className="sm:col-span-3">
            <CardContent className="py-10 text-center text-muted-foreground">
              No membership tiers configured. Add one from Settings.
            </CardContent>
          </Card>
        )}
      </div>

      <h2 className="text-lg font-semibold mb-3">Active memberships</h2>
      <DataTable filename="memberships" searchPlaceholder="Search member" rows={rows} columns={[
        { key: 'customer', header: 'Member' },
        { key: 'tier', header: 'Tier' },
        { key: 'start', header: 'Start' },
        { key: 'end', header: 'End' },
        { key: 'status', header: 'Status', kind: 'status' },
        { key: 'labs_used', header: 'Labs used' },
        { key: 'consults_used', header: 'Consults used' },
      ]} />
    </div>
  )
}
