import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { GenerateCodeForm } from './generate-code-form'

export default async function ReferralsPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const [{ data: codes }, { data: referrals }, { data: customers }] = await Promise.all([
    supabase.from('referral_codes').select('id, code, reward_value, uses, max_uses, active, customers(full_name, customer_no)')
      .order('created_at', { ascending: false }),
    supabase.from('referrals').select('id, created_at, reward_credited, reward_amount, referrer:customers!referrer_id(full_name), referred:customers!referred_id(full_name)')
      .order('created_at', { ascending: false }).limit(1000),
    supabase.from('customers').select('id, full_name, customer_no').order('full_name'),
  ])
  const canWrite = me.role !== 'viewer'
  return (
    <div className="space-y-6">
      <PageHeader title="Referrals" description="Referral codes, rewards and tracking." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Active codes</p><p className="text-2xl font-semibold">{(codes ?? []).filter((c) => c.active).length}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Total referrals</p><p className="text-2xl font-semibold">{(referrals ?? []).length}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Rewards given</p><p className="text-2xl font-semibold">{money((referrals ?? []).filter((r) => r.reward_credited).reduce((s, r) => s + Number(r.reward_amount ?? 0), 0))}</p></CardContent></Card>
      </div>
      {canWrite && (
        <Card>
          <CardHeader><CardTitle>Generate referral code</CardTitle></CardHeader>
          <CardContent><GenerateCodeForm customers={customers ?? []} /></CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Referral codes</CardTitle></CardHeader>
        <CardContent>
          <DataTable filename="referral-codes" rows={(codes ?? []).map((c) => {
            const cust = c.customers as unknown as { full_name: string; customer_no: string }
            return { id: c.id, code: c.code, customer: `${cust.full_name} (${cust.customer_no})`, reward: c.reward_value, uses: c.uses, max: c.max_uses ?? 'unlimited', status: c.active ? 'active' : 'inactive' } as Row
          })} columns={[
            { key: 'code', header: 'Code' }, { key: 'customer', header: 'Customer' },
            { key: 'reward', header: 'Reward (Ksh)', kind: 'money' }, { key: 'uses', header: 'Uses', kind: 'number' },
            { key: 'max', header: 'Max uses' }, { key: 'status', header: 'Status', kind: 'status' },
          ]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Recent referrals</CardTitle></CardHeader>
        <CardContent>
          <DataTable pageParam="referrals" filename="referrals" rows={(referrals ?? []).map((r) => {
            const referrer = r.referrer as unknown as { full_name: string } | null
            const referred = r.referred as unknown as { full_name: string } | null
            return { id: r.id, date: r.created_at, referrer: referrer?.full_name ?? '', referred: referred?.full_name ?? '', reward: r.reward_credited ? money(r.reward_amount) : 'Pending' } as Row
          })} columns={[
            { key: 'date', header: 'Date', kind: 'date' }, { key: 'referrer', header: 'Referrer' },
            { key: 'referred', header: 'Referred' }, { key: 'reward', header: 'Reward' },
          ]} />
        </CardContent>
      </Card>
    </div>
  )
}
