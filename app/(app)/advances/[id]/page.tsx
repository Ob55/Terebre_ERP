import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { AdvanceActions } from './advance-actions'

export default async function AdvanceDetailPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: adv } = await supabase.from('advances')
    .select('*, profiles!advances_staff_id_fkey(full_name), approver:profiles!advances_approved_by_fkey(full_name)')
    .eq('id', id).maybeSingle()
  if (!adv) notFound()
  const staff = (adv.profiles as unknown as { full_name: string } | null)?.full_name ?? 'Unknown'
  const approver = (adv.approver as unknown as { full_name: string } | null)?.full_name
  return (
    <div className="space-y-6">
      <PageHeader title={adv.advance_no} description={staff}>
        <StatusBadge status={adv.status} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Amount</p><p className="text-2xl font-semibold tabular-nums">{money(adv.amount)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Balance</p><p className="text-2xl font-semibold tabular-nums">{money(adv.balance)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Deadline</p><p className="text-2xl font-semibold">{adv.accounting_deadline ? date(adv.accounting_deadline) : 'None set'}</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><p className="text-sm text-muted-foreground">Purpose</p><p>{adv.purpose}</p></div>
          {approver && <div><p className="text-sm text-muted-foreground">Approved by</p><p>{approver}</p></div>}
          {adv.disbursed_at && <div><p className="text-sm text-muted-foreground">Disbursed</p><p>{date(adv.disbursed_at)}</p></div>}
          {adv.accounted_at && <div><p className="text-sm text-muted-foreground">Accounted</p><p>{date(adv.accounted_at)}</p></div>}
        </CardContent>
      </Card>
      <AdvanceActions advance={adv} role={me.role} />
    </div>
  )
}
