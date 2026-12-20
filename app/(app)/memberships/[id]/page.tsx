import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata = { title: 'Membership' }

export default async function MembershipDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()
  const { data: m } = await supabase.from('memberships')
    .select('*, customers(id, full_name), membership_tiers(name, price, lab_panels_included, consultations_included, member_discount_pct, coach_access)')
    .eq('id', id).single()
  if (!m) notFound()

  const cust = m.customers as unknown as { id: string; full_name: string } | null
  const tier = m.membership_tiers as unknown as { name: string; price: number; lab_panels_included: number; consultations_included: number; member_discount_pct: number; coach_access: boolean } | null

  return (
    <div className="max-w-2xl">
      <PageHeader title={`${cust?.full_name ?? 'Unknown'} membership`}>
        <StatusBadge status={m.status} />
      </PageHeader>

      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Membership details</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
            <div><p className="text-muted-foreground">Member</p><Link href={`/customers/${cust?.id}`} className="font-medium text-primary hover:underline">{cust?.full_name ?? '-'}</Link></div>
            <div><p className="text-muted-foreground">Tier</p><p className="font-semibold">{tier?.name ?? '-'}</p></div>
            <div><p className="text-muted-foreground">Period</p><p>{date(m.start_date)} to {date(m.end_date)}</p></div>
            <div><p className="text-muted-foreground">Price</p><p>{money(tier?.price ?? 0)}</p></div>
            <div><p className="text-muted-foreground">Lab panels</p><p>{m.lab_panels_used} / {tier?.lab_panels_included ?? 0} used</p></div>
            <div><p className="text-muted-foreground">Consultations</p><p>{m.consultations_used} / {tier?.consultations_included ?? 0} used</p></div>
            {(tier?.member_discount_pct ?? 0) > 0 && <div><p className="text-muted-foreground">Member discount</p><p>{tier?.member_discount_pct}%</p></div>}
            {tier?.coach_access && <div><p className="text-muted-foreground">Coach access</p><p className="text-green-600">Yes</p></div>}
            <div><p className="text-muted-foreground">Auto-renew</p><p>{m.auto_renew ? 'Yes' : 'No'}</p></div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
