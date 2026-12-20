import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { ExpenseActions } from './expense-actions'

export default async function ExpenseDetailPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: exp } = await supabase.from('expenses')
    .select('*, profiles!expenses_staff_id_fkey(full_name), expense_categories(name), approver:profiles!expenses_approved_by_fkey(full_name)')
    .eq('id', id).maybeSingle()
  if (!exp) notFound()
  const staff = (exp.profiles as unknown as { full_name: string } | null)?.full_name ?? 'Unknown'
  const category = (exp.expense_categories as unknown as { name: string } | null)?.name ?? 'Uncategorised'
  const approver = (exp.approver as unknown as { full_name: string } | null)?.full_name
  return (
    <div className="space-y-6">
      <PageHeader title={exp.expense_no} description={`${staff} · ${category}`}>
        <StatusBadge status={exp.status} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Amount</p><p className="text-2xl font-semibold tabular-nums">{money(exp.amount)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Date</p><p className="text-2xl font-semibold">{date(exp.expense_date)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Status</p><p className="text-2xl font-semibold capitalize">{exp.status}</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><p className="text-sm text-muted-foreground">Description</p><p>{exp.description}</p></div>
          {exp.receipt_url && <div><p className="text-sm text-muted-foreground">Receipt</p><a href={exp.receipt_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 underline">View receipt</a></div>}
          {approver && <div><p className="text-sm text-muted-foreground">{exp.status === 'rejected' ? 'Rejected by' : 'Approved by'}</p><p>{approver}</p></div>}
          {exp.rejection_reason && <div><p className="text-sm text-muted-foreground">Rejection reason</p><p className="text-red-600">{exp.rejection_reason}</p></div>}
        </CardContent>
      </Card>
      <ExpenseActions expense={exp} role={me.role} userId={me.id} />
    </div>
  )
}
