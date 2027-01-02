import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { CustomerPanel, Facts, Panel, RecordHero, Split } from '@/components/record'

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

  const used = (label: string, n: number, of: number) => (
    <div key={label}>
      <div className="flex justify-between gap-4"><span>{label}</span><span className="tabular-nums text-muted-foreground">{n} of {of} used</span></div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[#4A8C2A]" style={{ width: `${of > 0 ? Math.min(100, (n / of) * 100) : 0}%` }} /></div>
    </div>
  )

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/memberships', label: 'Memberships' }} label={`${tier?.name ?? ''} membership`.trim()} title={cust?.full_name ?? 'Unknown'} status={m.status}
        meta={[`${date(m.start_date)} to ${date(m.end_date)}`]} amountLabel="Price" amount={money(tier?.price ?? 0)} />
      <Split aside={<>
        {cust && <CustomerPanel id={cust.id} name={cust.full_name} lines={[]} />}
        <Panel title="Included"><div className="space-y-5">{used('Lab panels', m.lab_panels_used, tier?.lab_panels_included ?? 0)}{used('Consultations', m.consultations_used, tier?.consultations_included ?? 0)}</div></Panel>
      </>}>
        <Panel title="Membership details">
          <Facts wide items={[
            ['Tier', tier?.name ?? '-'], ['Starts', date(m.start_date)], ['Ends', date(m.end_date)], ['Price', money(tier?.price ?? 0)],
            ['Member discount', (tier?.member_discount_pct ?? 0) > 0 && `${tier?.member_discount_pct}%`], ['Coach access', tier?.coach_access ? 'Yes' : 'No'], ['Renews by itself', m.auto_renew ? 'Yes' : 'No'],
          ]} />
        </Panel>
      </Split>
    </div>
  )
}
