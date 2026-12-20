import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { TopUpForm, SweepForm } from './topup-form'
import { cn } from '@/lib/utils'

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
    <div className="max-w-2xl">
      <PageHeader title={profile?.full_name ?? 'Staff Account'} description="Float account details and top-up." back="/staff-accounts" />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Balance</p>
          <p className={cn('text-xl font-semibold tabular-nums', bal > limit ? 'text-red-600' : '')}>{money(bal)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Float limit</p>
          <p className="text-xl font-semibold tabular-nums">{money(limit)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Carry-over limit</p>
          <p className="text-xl font-semibold tabular-nums">{money(carry)}</p>
        </CardContent></Card>
      </div>
      <div className="mb-6">
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>Balance</span><span>{pct}% of limit</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-muted">
          <div className={cn('h-full rounded-full transition-all', pct > 100 ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-green-500')} style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </div>
      <Card className="mb-6">
        <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{profile?.email ?? '—'}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Role</span><span className="capitalize">{profile?.role ?? '—'}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Status</span><StatusBadge status={account.status} /></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Updated</span><span>{dateTime(account.updated_at)}</span></div>
        </CardContent>
      </Card>
      {me.role === 'admin' && (
        <>
          <Card className="mb-4">
            <CardHeader><CardTitle className="text-base">Top up float</CardTitle></CardHeader>
            <CardContent><TopUpForm accountId={id} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Month-end sweep</CardTitle></CardHeader>
            <CardContent><SweepForm accountId={id} /></CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
