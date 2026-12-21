import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type Row } from '@/components/data-table'
import { dateTime } from '@/lib/format'

export const metadata = { title: 'AI Health Companion' }

export default async function CompanionPage() {
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()

  const { data: logs } = await supabase.from('ai_chat_logs')
    .select('id, customer_id, customers(full_name), question, flagged, created_at')
    .order('created_at', { ascending: false })
    .limit(100)

  const flagged = (logs ?? []).filter((l) => l.flagged)

  const rows: Row[] = (logs ?? []).map((l) => ({
    id: l.id,
    customer: (l.customers as unknown as { full_name: string } | null)?.full_name ?? '-',
    question: l.question?.slice(0, 80) + ((l.question?.length ?? 0) > 80 ? '...' : ''),
    flagged: l.flagged ? 'Yes' : 'No',
    date: dateTime(l.created_at),
  }))

  return (
    <div className="space-y-4">
      <PageHeader title="AI Health Companion" back="/health" description="AI-assisted health Q&A. All conversations logged and reviewable by the care team." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Total conversations</p><p className="text-2xl font-semibold tabular-nums">{logs?.length ?? 0}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Flagged for review</p><p className="text-2xl font-semibold tabular-nums text-amber-600">{flagged.length}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Status</p><p className="text-sm font-medium text-muted-foreground">Requires LLM API key in Settings to enable member-facing chat</p></CardContent></Card>
      </div>
      <DataTable
        filename="ai-companion-logs"
        searchPlaceholder="Search questions"
        rows={rows}
        columns={[
          { key: 'customer', header: 'Member' },
          { key: 'question', header: 'Question' },
          { key: 'flagged', header: 'Flagged', kind: 'status' },
          { key: 'date', header: 'Date' },
        ]}
      />
    </div>
  )
}
