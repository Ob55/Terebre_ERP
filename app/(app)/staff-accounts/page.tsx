import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Staff Accounts' }

export default async function StaffAccountsPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: accounts } = await supabase.from('staff_accounts')
    .select('id, float_limit, carry_over_limit, balance, status, profiles!staff_accounts_profile_id_fkey(full_name, role)')
    .order('created_at')

  const rows = accounts ?? []
  const totalBalance = rows.reduce((s, a) => s + Number(a.balance ?? 0), 0)
  const totalLimit = rows.reduce((s, a) => s + Number(a.float_limit ?? 0), 0)

  return (
    <div>
      <PageHeader title="Staff Accounts" description="Float balances and limits for every staff member who handles money." />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Total floats held</p>
          <p className="text-xl font-semibold tabular-nums">{money(totalBalance)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Total float limits</p>
          <p className="text-xl font-semibold tabular-nums">{money(totalLimit)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Accounts</p>
          <p className="text-xl font-semibold tabular-nums">{rows.length}</p>
        </CardContent></Card>
      </div>
      <div className="space-y-3">
        {rows.map((a) => {
          const profile = a.profiles as unknown as { full_name: string; role: string } | null
          const bal = Number(a.balance ?? 0)
          const limit = Number(a.float_limit ?? 0)
          const pct = limit > 0 ? Math.round((bal / limit) * 100) : 0
          return (
            <Link key={a.id} href={`/staff-accounts/${a.id}`} className="block rounded-xl border p-4 transition-colors hover:bg-muted/40">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{profile?.full_name ?? 'Unknown'}</p>
                  <p className="text-xs text-muted-foreground capitalize">{profile?.role ?? ''}</p>
                </div>
                <div className="text-right">
                  <p className={cn('text-lg font-semibold tabular-nums', bal > limit ? 'text-red-600' : '')}>{money(bal)}</p>
                  <p className="text-xs text-muted-foreground">of {money(limit)} limit</p>
                </div>
              </div>
              {limit > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={cn('h-full rounded-full', pct > 100 ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-green-500')} style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>
              )}
            </Link>
          )
        })}
        {rows.length === 0 && (
          <Card><CardContent className="py-10 text-center text-muted-foreground">
            No staff accounts set up yet. Create them in the Users page.
          </CardContent></Card>
        )}
      </div>
    </div>
  )
}
