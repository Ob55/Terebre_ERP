import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'

export const metadata = { title: 'Health Profiles' }

export default async function HealthPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: profiles } = await supabase
    .from('health_profiles')
    .select('id, customer_id, wellness_score, last_checkin_at, consent_health, customers(full_name, phone)')
    .order('updated_at', { ascending: false })

  const rows: Row[] = (profiles ?? []).map((p) => {
    const c = p.customers as unknown as { full_name: string; phone: string } | null
    return {
      id: p.id,
      _href: `/health/${p.customer_id}`,
      customer: c?.full_name ?? '',
      phone: c?.phone ?? '',
      wellness_score: p.wellness_score ?? '-',
      last_checkin: p.last_checkin_at ?? '',
      consent: p.consent_health ? 'Yes' : 'No',
    }
  })

  return (
    <div>
      <PageHeader title="Health Profiles" description="Member health data and wellness tracking." />
      <DataTable filename="health-profiles" searchPlaceholder="Search member name" rows={rows} columns={[
        { key: 'customer', header: 'Member' },
        { key: 'phone', header: 'Phone' },
        { key: 'wellness_score', header: 'Wellness Score' },
        { key: 'last_checkin', header: 'Last Check-in', kind: 'date' },
        { key: 'consent', header: 'Consent', kind: 'status' },
      ]} />
    </div>
  )
}
