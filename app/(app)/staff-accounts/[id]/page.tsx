import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, dateTime } from '@/lib/format'
import { TopUpForm, SweepForm } from './topup-form'
import { cn } from '@/lib/utils'
import { ROLE_LABEL, type Role } from '@/lib/types'
import { Facts, Panel, RecordHero, Split } from '@/components/record'

export default async function StaffAccountDetailPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: account } = await supabase.from('staff_accounts')
    .select('*, profiles!staff_accounts_profile_id_fkey(full_name, email, role)')
    .eq('id', id).single()
  if (!account) notFound()
  const profile = account.profiles as unknown as { full_name: string; email: string | null; role: string } | null
  const bal = Number(account.balance ?? 0)
  const limit = Number(account.float_limit ?? 0)
  const carry = Number(account.carry_over_limit ?? 0)
  const pct = limit > 0 ? Math.round((bal / limit) * 100) : 0

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/staff-accounts', label: 'Staff accounts' }} label="Staff float" title={profile?.full_name ?? 'Staff account'} status={account.status}
        meta={[profile?.role && ROLE_LABEL[profile.role as Role], profile?.email]} amountLabel="Balance" amount={money(bal)} />
      <Split aside={
        <Panel title="Details">
          <Facts items={[['Email', profile?.email ?? '—'], ['Role', (profile?.role && ROLE_LABEL[profile.role as Role]) ?? '—'], ['Updated', dateTime(account.updated_at)]]} />
        </Panel>
      }>
        <Panel title="Balance against the limit" action={<span className="tabular-nums text-muted-foreground">{pct}% of limit</span>}>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full', pct > 100 ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-[#4A8C2A]')} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <div className="mt-6"><Facts wide items={[['Balance', <span key="b" className={cn('tabular-nums', bal > limit && 'text-red-600')}>{money(bal)}</span>], ['Float limit', money(limit)], ['Carry-over limit', money(carry)]]} /></div>
        </Panel>
        {me.role === 'admin' && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Top up float"><TopUpForm accountId={id} /></Panel>
            <Panel title="Month-end sweep"><SweepForm accountId={id} /></Panel>
          </div>
        )}
      </Split>
    </div>
  )
}
